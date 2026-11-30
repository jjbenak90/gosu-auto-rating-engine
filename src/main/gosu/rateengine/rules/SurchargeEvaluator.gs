package rateengine.rules

uses rateengine.db.DatabaseManager
uses rateengine.model.PolicyRiskProfile
uses java.math.BigDecimal
uses java.math.RoundingMode
uses java.util.Date

class SurchargeEvaluator {

  private static final var FACTOR_SCALE : int = 4

  public static function getDefaultSurchargeBlock() : block(profile : PolicyRiskProfile) : BigDecimal {
    return getDefaultSurchargeBlock(new Date())
  }

  public static function getDefaultSurchargeBlock(ratingDate : Date) : block(profile : PolicyRiskProfile) : BigDecimal {
    var effectiveDate = ratingDate != null ? ratingDate : new Date()
    var highRiskMultiplier = DatabaseManager.fetchSystemParameter("HIGH_RISK_SURCHARGE_MULTIPLIER", effectiveDate)
    var standardMultiplier = DatabaseManager.fetchSystemParameter("STANDARD_SURCHARGE_MULTIPLIER", effectiveDate)
    var preferredMultiplier = DatabaseManager.fetchSystemParameter("PREFERRED_SURCHARGE_MULTIPLIER", effectiveDate)

    return \ profile : PolicyRiskProfile -> {
      if (profile.UnderwritingTier == UnderwritingRuleEvaluator.TIER_HIGH_RISK) {
        return highRiskMultiplier
      } else if (profile.UnderwritingTier == UnderwritingRuleEvaluator.TIER_PREFERRED) {
        return preferredMultiplier
      } else {
        return standardMultiplier
      }
    }
  }

  public static function evaluateDynamicSurcharge(
      profile : PolicyRiskProfile,
      surchargeRule : block(profile : PolicyRiskProfile) : BigDecimal
  ) : BigDecimal {
    if (surchargeRule == null) {
      return BigDecimal.ONE.setScale(FACTOR_SCALE, RoundingMode.HALF_UP)
    }
    var rawFactor = surchargeRule(profile)
    var effectiveFactor = rawFactor != null ? rawFactor : BigDecimal.ONE
    return effectiveFactor.setScale(FACTOR_SCALE, RoundingMode.HALF_UP)
  }
}