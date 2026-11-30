package rateengine.rules

uses rateengine.db.DatabaseManager
uses rateengine.db.handlers.SystemParameterHandler
uses rateengine.model.PolicyRiskProfile
uses java.math.BigDecimal

class UnderwritingRuleEvaluator {

  private static final var MIN_ELIGIBLE_DRIVER_AGE : int = 16
  private static final var MAX_ELIGIBLE_DRIVER_AGE : int = 105
  private static final var PREFERRED_MIN_AGE : int = 25
  private static final var HIGH_RISK_UNDERAGE_THRESHOLD : int = 21
  private static final var HIGH_RISK_MAX_ACCIDENTS : int = 1
  private static final var HIGH_RISK_MAX_VIOLATIONS : int = 2
  private static final var MIN_INCIDENT_COUNT : int = 0
  private static final var MIN_VEHICLE_SYMBOL : int = 1
  private static final var INITIAL_RISK_SCORE : BigDecimal = BigDecimal.ZERO
  private static final var UNDERAGE_SCORE_THRESHOLD : int = 25
  private static final var UNDERAGE_SCORE_WEIGHT : BigDecimal = new BigDecimal("4.0")
  private static final var MAJOR_VIOLATION_SCORE_WEIGHT : BigDecimal = new BigDecimal("25.0")
  private static final var MINOR_VIOLATION_SCORE_WEIGHT : BigDecimal = new BigDecimal("10.0")
  private static final var ACCIDENT_SCORE_WEIGHT : BigDecimal = new BigDecimal("20.0")
  private static final var VEHICLE_SYMBOL_SCORE_WEIGHT : BigDecimal = new BigDecimal("1.5")

  public static final var TIER_PREFERRED : String = "TIER_1_PREFERRED"
  public static final var TIER_STANDARD : String = "TIER_2_STANDARD"
  public static final var TIER_HIGH_RISK : String = "TIER_3_HIGH_RISK"

  public static function calculateTotalViolations(profile : PolicyRiskProfile) : int {
    if (profile == null) {
      return MIN_INCIDENT_COUNT
    }
    return profile.MajorViolations + profile.MinorViolations
  }

  public static function isHighRiskDriver(profile : PolicyRiskProfile) : boolean {
    if (profile == null) {
      return false
    }
    var hasMajorViolation = profile.MajorViolations > MIN_INCIDENT_COUNT
    var hasExcessAccidents = profile.AtFaultAccidents > HIGH_RISK_MAX_ACCIDENTS
    var hasExcessViolations = calculateTotalViolations(profile) > HIGH_RISK_MAX_VIOLATIONS
    var isUnderage = profile.DriverAge < HIGH_RISK_UNDERAGE_THRESHOLD
    return hasMajorViolation or hasExcessAccidents or hasExcessViolations or isUnderage
  }

  public static function fetchUnderwritingTier(profile : PolicyRiskProfile) : String {
    if (profile == null) {
      return TIER_STANDARD
    }
    if (isHighRiskDriver(profile)) {
      return TIER_HIGH_RISK
    }
    var isCleanRecord = calculateTotalViolations(profile) == MIN_INCIDENT_COUNT
        and profile.AtFaultAccidents == MIN_INCIDENT_COUNT
    if (isCleanRecord and profile.DriverAge >= PREFERRED_MIN_AGE) {
      return TIER_PREFERRED
    }
    return TIER_STANDARD
  }

  public static function evaluateDynamicModifier(profile : PolicyRiskProfile) : BigDecimal {
    var tier = fetchUnderwritingTier(profile)
    if (tier == TIER_HIGH_RISK) {
      return DatabaseManager.fetchSystemParameter(SystemParameterHandler.PARAM_HIGH_RISK_SURCHARGE_MULTIPLIER)
    } else if (tier == TIER_PREFERRED) {
      return DatabaseManager.fetchSystemParameter(SystemParameterHandler.PARAM_PREFERRED_SURCHARGE_MULTIPLIER)
    }
    return DatabaseManager.fetchSystemParameter(SystemParameterHandler.PARAM_STANDARD_SURCHARGE_MULTIPLIER)
  }

  public static function evaluateDynamicModifier(
      profile : PolicyRiskProfile,
      modifierLogic : block(profile : PolicyRiskProfile) : BigDecimal
  ) : BigDecimal {
    if (modifierLogic != null) {
      return modifierLogic(profile)
    }
    return evaluateDynamicModifier(profile)
  }

  public static function calculateActuarialRiskScore(profile : PolicyRiskProfile) : BigDecimal {
    if (profile == null) {
      return INITIAL_RISK_SCORE
    }
    var ageComponent = profile.DriverAge < UNDERAGE_SCORE_THRESHOLD
        ? new BigDecimal(UNDERAGE_SCORE_THRESHOLD - profile.DriverAge).multiply(UNDERAGE_SCORE_WEIGHT)
        : INITIAL_RISK_SCORE
    var majorComponent = new BigDecimal(profile.MajorViolations).multiply(MAJOR_VIOLATION_SCORE_WEIGHT)
    var minorComponent = new BigDecimal(profile.MinorViolations).multiply(MINOR_VIOLATION_SCORE_WEIGHT)
    var accidentComponent = new BigDecimal(profile.AtFaultAccidents).multiply(ACCIDENT_SCORE_WEIGHT)
    var symbolComponent = new BigDecimal(profile.VehicleSymbol).multiply(VEHICLE_SYMBOL_SCORE_WEIGHT)
    return ageComponent.add(majorComponent).add(minorComponent).add(accidentComponent).add(symbolComponent)
  }

  public static function isValidProfile(profile : PolicyRiskProfile) : boolean {
    if (profile == null) {
      return false
    }
    var hasTerritory = profile.TerritoryCode != null and profile.TerritoryCode.trim().length > MIN_INCIDENT_COUNT
    var hasValidAge = profile.DriverAge >= MIN_ELIGIBLE_DRIVER_AGE and profile.DriverAge <= MAX_ELIGIBLE_DRIVER_AGE
    var hasValidSymbol = profile.VehicleSymbol >= MIN_VEHICLE_SYMBOL
    var hasNonNegativeIncidents = profile.MajorViolations >= MIN_INCIDENT_COUNT
        and profile.MinorViolations >= MIN_INCIDENT_COUNT
        and profile.AtFaultAccidents >= MIN_INCIDENT_COUNT
    return hasTerritory and hasValidAge and hasValidSymbol and hasNonNegativeIncidents
  }
}