package rateengine.test

uses rateengine.db.DatabaseManager
uses rateengine.ProductionAutoRatingEngine
uses rateengine.model.PolicyRiskProfile
uses rateengine.model.RatingWorksheet
uses rateengine.rules.SurchargeEvaluator
uses java.math.BigDecimal
uses java.math.RoundingMode
uses java.sql.Timestamp
uses java.util.Calendar
uses java.util.Date

class AutoRatingEngineTest {

  private static final var STANDARD_TERRITORY_CODE : String = "68123"
  private static final var FALLBACK_TERRITORY_CODE : String = "99999"
  private static final var INVALID_TERRITORY_CODE : String = ""
  private static final var COMPREHENSIVE_COVERAGE : String = "COMPREHENSIVE"

  private static final var BASELINE_DRIVER_AGE : int = 24
  private static final var SENIOR_DRIVER_AGE : int = 72
  private static final var YOUTHFUL_DRIVER_AGE : int = 19
  private static final var INVALID_DRIVER_AGE : int = 15
  private static final var BASELINE_VEHICLE_SYMBOL : int = 12
  private static final var SENIOR_VEHICLE_SYMBOL : int = 8
  private static final var BASELINE_MINOR_VIOLATIONS : int = 1
  private static final var ZERO_INCIDENTS : int = 0
  private static final var MULTI_VIOLATION_MINOR_COUNT : int = 3
  private static final var MULTI_VIOLATION_MAJOR_COUNT : int = 1
  private static final var YOUTHFUL_ACCIDENT_COUNT : int = 1

  private static final var EXPECTED_STANDARD_PREMIUM : BigDecimal = new BigDecimal("1340.00")
  private static final var EXPECTED_FALLBACK_PREMIUM : BigDecimal = new BigDecimal("990.00")
  private static final var EXPECTED_SENIOR_PREMIUM : BigDecimal = new BigDecimal("879.75")
  private static final var EXPECTED_MULTI_VIOLATION_PREMIUM : BigDecimal = new BigDecimal("2985.00")
  private static final var EXPECTED_YOUTHFUL_HIGH_RISK_PREMIUM : BigDecimal = new BigDecimal("3108.75")
  private static final var EXPECTED_PRE_REVISION_PREMIUM : BigDecimal = new BigDecimal("1270.00")
  private static final var EXPECTED_POST_REVISION_PREMIUM : BigDecimal = new BigDecimal("1340.00")
  private static final var EXPECTED_COMPREHENSIVE_68123 : BigDecimal = new BigDecimal("180.00")
  private static final var EXPECTED_FALLBACK_BASE_RATE : BigDecimal = new BigDecimal("300.00")
  private static final var EXPECTED_WORKSHEET_STEPS : int = 6
  private static final var EXPECTED_WORKSHEET_COLLISION_TOTAL : BigDecimal = new BigDecimal("400.00")
  private static final var WORKSHEET_TOLERANCE : BigDecimal = new BigDecimal("0.01")
  private static final var EXPECTED_CUSTOM_BLOCK_FACTOR : BigDecimal = new BigDecimal("1.1500")

  private static final var STEP_COLLISION_BASE : String = "COLLISION_BASE"
  private static final var PARAM_HIGH_RISK_MULTIPLIER : String = "HIGH_RISK_SURCHARGE_MULTIPLIER"
  private static final var TIER_PREFERRED : String = "TIER_1_PREFERRED"
  private static final var TIER_STANDARD : String = "TIER_2_STANDARD"
  private static final var TIER_HIGH_RISK : String = "TIER_3_HIGH_RISK"

  private static final var PREMIUM_TOLERANCE : BigDecimal = new BigDecimal("0.01")
  private static final var FACTOR_SCALE : int = 4
  private static final var FACTOR_TOLERANCE : BigDecimal = new BigDecimal("0.001")

  private static final var REVISION_YEAR : int = 2026
  private static final var PRE_REVISION_MONTH : int = Calendar.MARCH
  private static final var POST_REVISION_MONTH : int = Calendar.SEPTEMBER
  private static final var REVISION_DAY_OF_MONTH : int = 15

  private static final var RUN_BUFFER_MILLIS : long = 1000L
  private static final var TEST_AUDIT_PREMIUMS : BigDecimal[] = {
    new BigDecimal("879.75"),
    new BigDecimal("990.00"),
    new BigDecimal("1270.00"),
    new BigDecimal("1340.00"),
    new BigDecimal("2985.00"),
    new BigDecimal("3108.75")
  }

  public static function main(args : String[]) {
    var runStart = new Timestamp(System.currentTimeMillis() - RUN_BUFFER_MILLIS)
    try {
      testEnhancementPropertiesAndTiers()
      testUnderwritingTierClassification()
      testBlockCustomModifiers()
      testYouthfulHighRiskDriver()
      testTerritoryFallbackLookup()
      testStandardPolicyRating()
      testSeniorDriverDiscount()
      testMultipleMvrViolations()
      testEffectiveDatedRateRevision()
      testEnhancementsAndBlocks()
      testRatingWorksheetAuditTrace()
      testInvalidProfileRejected()
      testComprehensiveAndDefaultParameterFallback()
      testCleanupAuditLogNullAndEmptyPremiums()
    } finally {
      var runEnd = new Timestamp(System.currentTimeMillis() + RUN_BUFFER_MILLIS)
      DatabaseManager.cleanupQuoteAuditLog(runStart, runEnd, TEST_AUDIT_PREMIUMS)
    }
  }

  public static function runAllTests() {
    main(null)
  }

  private static function createBaselineProfile() : PolicyRiskProfile {
    var profile = new PolicyRiskProfile()
    profile.TerritoryCode = STANDARD_TERRITORY_CODE
    profile.DriverAge = BASELINE_DRIVER_AGE
    profile.VehicleSymbol = BASELINE_VEHICLE_SYMBOL
    profile.MajorViolations = ZERO_INCIDENTS
    profile.MinorViolations = BASELINE_MINOR_VIOLATIONS
    profile.AtFaultAccidents = ZERO_INCIDENTS
    return profile
  }

  public static function testEnhancementPropertiesAndTiers() {
    print("- testEnhancementPropertiesAndTiers")
    var profile = createBaselineProfile()
    var tier = profile.UnderwritingTier
    if (tier != TIER_STANDARD) {
      throw new RuntimeException("testEnhancementPropertiesAndTiers failed: expected ${TIER_STANDARD}, got ${tier}")
    }
    print("[PASS] testEnhancementPropertiesAndTiers (tier=${tier})")
    print("  SUCCESS ")
  }

  public static function testUnderwritingTierClassification() {
    print("- testUnderwritingTierClassification")

    var preferredProfile = createBaselineProfile()
    preferredProfile.DriverAge = SENIOR_DRIVER_AGE
    preferredProfile.MinorViolations = ZERO_INCIDENTS
    if (preferredProfile.UnderwritingTier != TIER_PREFERRED) {
      throw new RuntimeException("testUnderwritingTierClassification failed: expected ${TIER_PREFERRED}, got ${preferredProfile.UnderwritingTier}")
    }

    var highRiskProfile = createBaselineProfile()
    highRiskProfile.MajorViolations = MULTI_VIOLATION_MAJOR_COUNT
    if (highRiskProfile.UnderwritingTier != TIER_HIGH_RISK) {
      throw new RuntimeException("testUnderwritingTierClassification failed: expected ${TIER_HIGH_RISK}, got ${highRiskProfile.UnderwritingTier}")
    }

    print("[PASS] testUnderwritingTierClassification")
    print("  SUCCESS ")
  }

  public static function testStandardPolicyRating() {
    print("- testStandardPolicyRating")
    var profile = createBaselineProfile()
    var premium = ProductionAutoRatingEngine.calculatePolicyPremium(profile)
    if (premium.subtract(EXPECTED_STANDARD_PREMIUM).abs().compareTo(PREMIUM_TOLERANCE) > 0) {
      throw new RuntimeException("testStandardPolicyRating failed: expected ${EXPECTED_STANDARD_PREMIUM}, got ${premium}")
    }
    print("[PASS] testStandardPolicyRating")
    print("  SUCCESS ")
  }

  public static function testTerritoryFallbackLookup() {
    print("- testTerritoryFallbackLookup")
    var profile = createBaselineProfile()
    profile.TerritoryCode = FALLBACK_TERRITORY_CODE
    var premium = ProductionAutoRatingEngine.calculatePolicyPremium(profile)
    if (premium.subtract(EXPECTED_FALLBACK_PREMIUM).abs().compareTo(PREMIUM_TOLERANCE) > 0) {
      throw new RuntimeException("testTerritoryFallbackLookup failed: expected ${EXPECTED_FALLBACK_PREMIUM}, got ${premium}")
    }
    print("[PASS] testTerritoryFallbackLookup (premium=${premium})")
    print("  SUCCESS ")
  }

  public static function testMultipleMvrViolations() {
    print("- testMultipleMvrViolations")
    var profile = createBaselineProfile()
    profile.MajorViolations = MULTI_VIOLATION_MAJOR_COUNT
    profile.MinorViolations = MULTI_VIOLATION_MINOR_COUNT
    var premium = ProductionAutoRatingEngine.calculatePolicyPremium(profile)
    if (premium.subtract(EXPECTED_MULTI_VIOLATION_PREMIUM).abs().compareTo(PREMIUM_TOLERANCE) > 0) {
      throw new RuntimeException("testMultipleMvrViolations failed: expected ${EXPECTED_MULTI_VIOLATION_PREMIUM}, got ${premium}")
    }
    print("[PASS] testMultipleMvrViolations (premium=${premium})")
    print("  SUCCESS ")
  }

  public static function testRatingWorksheetAuditTrace() {
    print("- testRatingWorksheetAuditTrace")
    var profile = createBaselineProfile()
    var worksheet : RatingWorksheet = ProductionAutoRatingEngine.ratePolicy(profile)
    worksheet.printWorksheet()

    if (worksheet.Steps.size() != EXPECTED_WORKSHEET_STEPS) {
      throw new RuntimeException("testRatingWorksheetAuditTrace failed: expected ${EXPECTED_WORKSHEET_STEPS} rating steps, got ${worksheet.Steps.size()}")
    }

    var collisionStep = worksheet.getStep(STEP_COLLISION_BASE)
    if (collisionStep == null
        or collisionStep.RunningTotal.subtract(EXPECTED_WORKSHEET_COLLISION_TOTAL).abs().compareTo(WORKSHEET_TOLERANCE) > 0) {
      throw new RuntimeException("testRatingWorksheetAuditTrace collision base failed: expected ${EXPECTED_WORKSHEET_COLLISION_TOTAL}, got ${collisionStep?.RunningTotal}")
    }

    print("[PASS] testRatingWorksheetAuditTrace")
    print("  SUCCESS ")
  }

  public static function testBlockCustomModifiers() {
    print("- testBlockCustomModifiers")
    var profile = createBaselineProfile()
    var factor : BigDecimal = SurchargeEvaluator.evaluateDynamicSurcharge(profile, \ p -> EXPECTED_CUSTOM_BLOCK_FACTOR)
    if (factor.subtract(EXPECTED_CUSTOM_BLOCK_FACTOR).abs().compareTo(FACTOR_TOLERANCE) > 0) {
      throw new RuntimeException("testBlockCustomModifiers failed: expected ${EXPECTED_CUSTOM_BLOCK_FACTOR}, got ${factor}")
    }
    print("[PASS] testBlockCustomModifiers (factor=${factor})")
    print("  SUCCESS ")
  }

  public static function testEnhancementsAndBlocks() {
    print("- testEnhancementsAndBlocks")
    var profile = createBaselineProfile()
    profile.MajorViolations = MULTI_VIOLATION_MAJOR_COUNT

    var expectedMultiplier : BigDecimal = DatabaseManager.fetchSystemParameter(PARAM_HIGH_RISK_MULTIPLIER, new Date())
    var blockRule = SurchargeEvaluator.getDefaultSurchargeBlock()
    var factor : BigDecimal = SurchargeEvaluator.evaluateDynamicSurcharge(profile, blockRule)
    var expectedBd : BigDecimal = expectedMultiplier.setScale(FACTOR_SCALE, RoundingMode.HALF_UP)

    if (factor.subtract(expectedBd).abs().compareTo(FACTOR_TOLERANCE) > 0) {
      throw new RuntimeException("testEnhancementsAndBlocks failed: expected ${expectedMultiplier} surcharge factor, got ${factor}")
    }
    print("[PASS] testEnhancementsAndBlocks")
    print("  SUCCESS ")
  }

  public static function testYouthfulHighRiskDriver() {
    print("- testYouthfulHighRiskDriver")
    var profile = createBaselineProfile()
    profile.DriverAge = YOUTHFUL_DRIVER_AGE
    profile.MajorViolations = MULTI_VIOLATION_MAJOR_COUNT
    profile.AtFaultAccidents = YOUTHFUL_ACCIDENT_COUNT
    var premium = ProductionAutoRatingEngine.calculatePolicyPremium(profile)
    if (premium.subtract(EXPECTED_YOUTHFUL_HIGH_RISK_PREMIUM).abs().compareTo(PREMIUM_TOLERANCE) > 0) {
      throw new RuntimeException("testYouthfulHighRiskDriver failed: expected ${EXPECTED_YOUTHFUL_HIGH_RISK_PREMIUM}, got ${premium}")
    }
    print("[PASS] testYouthfulHighRiskDriver (premium=${premium})")
    print("  SUCCESS ")
  }

  public static function testSeniorDriverDiscount() {
    print("- testSeniorDriverDiscount")
    var profile = createBaselineProfile()
    profile.DriverAge = SENIOR_DRIVER_AGE
    profile.VehicleSymbol = SENIOR_VEHICLE_SYMBOL
    profile.MinorViolations = ZERO_INCIDENTS
    var premium = ProductionAutoRatingEngine.calculatePolicyPremium(profile)
    if (premium.subtract(EXPECTED_SENIOR_PREMIUM).abs().compareTo(PREMIUM_TOLERANCE) > 0) {
      throw new RuntimeException("testSeniorDriverDiscount failed: expected ${EXPECTED_SENIOR_PREMIUM}, got ${premium}")
    }
    print("[PASS] testSeniorDriverDiscount (premium=${premium})")
    print("  SUCCESS ")
  }

  public static function testEffectiveDatedRateRevision() {
    print("- testEffectiveDatedRateRevision")
    var priorDate = buildDate(REVISION_YEAR, PRE_REVISION_MONTH, REVISION_DAY_OF_MONTH)
    var postDate = buildDate(REVISION_YEAR, POST_REVISION_MONTH, REVISION_DAY_OF_MONTH)

    var priorPremium = ProductionAutoRatingEngine.calculatePolicyPremium(createBaselineProfile(), priorDate)
    var postPremium = ProductionAutoRatingEngine.calculatePolicyPremium(createBaselineProfile(), postDate)

    if (priorPremium.subtract(EXPECTED_PRE_REVISION_PREMIUM).abs().compareTo(PREMIUM_TOLERANCE) > 0
        or postPremium.subtract(EXPECTED_POST_REVISION_PREMIUM).abs().compareTo(PREMIUM_TOLERANCE) > 0
        or priorPremium.subtract(postPremium).abs().compareTo(PREMIUM_TOLERANCE) <= 0) {
      throw new RuntimeException("testEffectiveDatedRateRevision failed: expected distinct premiums for ${priorDate} (${priorPremium}) vs ${postDate} (${postPremium})")
    }

    print("[PASS] testEffectiveDatedRateRevision (prior=${priorPremium}, post=${postPremium})")
    print("  SUCCESS ")
  }

  public static function testInvalidProfileRejected() {
    print("- testInvalidProfileRejected")

    var invalidAgeProfile = createBaselineProfile()
    invalidAgeProfile.DriverAge = INVALID_DRIVER_AGE
    var threwForAge = false
    try {
      ProductionAutoRatingEngine.ratePolicy(invalidAgeProfile)
    } catch (e : RuntimeException) {
      threwForAge = true
    }
    if (not threwForAge) {
      throw new RuntimeException("testInvalidProfileRejected failed: expected exception for driver age ${INVALID_DRIVER_AGE}")
    }

    var invalidTerritoryProfile = createBaselineProfile()
    invalidTerritoryProfile.TerritoryCode = INVALID_TERRITORY_CODE
    var threwForTerritory = false
    try {
      ProductionAutoRatingEngine.ratePolicy(invalidTerritoryProfile)
    } catch (e : RuntimeException) {
      threwForTerritory = true
    }
    if (not threwForTerritory) {
      throw new RuntimeException("testInvalidProfileRejected failed: expected exception for blank territory code")
    }

    print("[PASS] testInvalidProfileRejected")
    print("  SUCCESS ")
  }

  public static function testComprehensiveAndDefaultParameterFallback() {
    print("- testComprehensiveAndDefaultParameterFallback")

    var compRate = DatabaseManager.fetchBaseLossCost(STANDARD_TERRITORY_CODE, COMPREHENSIVE_COVERAGE)
    if (compRate.subtract(EXPECTED_COMPREHENSIVE_68123).abs().compareTo(PREMIUM_TOLERANCE) > 0) {
      throw new RuntimeException("testComprehensiveAndDefaultParameterFallback failed: expected ${EXPECTED_COMPREHENSIVE_68123}, got ${compRate}")
    }

    var fallbackBase = DatabaseManager.fetchBaseLossCost(FALLBACK_TERRITORY_CODE, COMPREHENSIVE_COVERAGE)
    if (fallbackBase.subtract(EXPECTED_FALLBACK_BASE_RATE).abs().compareTo(PREMIUM_TOLERANCE) > 0) {
      throw new RuntimeException("testComprehensiveAndDefaultParameterFallback failed: expected ${EXPECTED_FALLBACK_BASE_RATE}, got ${fallbackBase}")
    }

    print("[PASS] testComprehensiveAndDefaultParameterFallback")
    print("  SUCCESS ")
  }

  public static function testCleanupAuditLogNullAndEmptyPremiums() {
    print("- testCleanupAuditLogNullAndEmptyPremiums")
    var now = new Timestamp(System.currentTimeMillis())
    DatabaseManager.cleanupQuoteAuditLog(now, now, null)
    DatabaseManager.cleanupQuoteAuditLog(now, now, new BigDecimal[] {})
    print("[PASS] testCleanupAuditLogNullAndEmptyPremiums")
    print("  SUCCESS ")
  }

  private static function buildDate(year : int, month : int, day : int) : Date {
    var cal = Calendar.getInstance()
    cal.set(Calendar.YEAR, year)
    cal.set(Calendar.MONTH, month)
    cal.set(Calendar.DAY_OF_MONTH, day)
    cal.set(Calendar.HOUR_OF_DAY, 0)
    cal.set(Calendar.MINUTE, 0)
    cal.set(Calendar.SECOND, 0)
    cal.set(Calendar.MILLISECOND, 0)
    return cal.getTime()
  }
}