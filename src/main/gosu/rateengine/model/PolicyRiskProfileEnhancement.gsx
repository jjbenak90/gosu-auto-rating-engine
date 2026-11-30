package rateengine.model

uses rateengine.rules.UnderwritingRuleEvaluator
uses java.math.BigDecimal

enhancement PolicyRiskProfileEnhancement : PolicyRiskProfile {

  property get TotalViolations() : int {
    return UnderwritingRuleEvaluator.calculateTotalViolations(this)
  }

  property get IsHighRiskDriver() : boolean {
    return UnderwritingRuleEvaluator.isHighRiskDriver(this)
  }

  property get UnderwritingTier() : String {
    return UnderwritingRuleEvaluator.fetchUnderwritingTier(this)
  }

  function evaluateCustomModifier(modifierLogic : block(profile : PolicyRiskProfile) : BigDecimal) : BigDecimal {
    return UnderwritingRuleEvaluator.evaluateDynamicModifier(this, modifierLogic)
  }

  property get ActuarialRiskScore() : BigDecimal {
    return UnderwritingRuleEvaluator.calculateActuarialRiskScore(this)
  }

  function validateProfileData() : boolean {
    return UnderwritingRuleEvaluator.isValidProfile(this)
  }
}