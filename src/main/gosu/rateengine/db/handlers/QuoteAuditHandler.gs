package rateengine.db.handlers

uses rateengine.db.hibernate.HibernateSessionManager
uses rateengine.db.hibernate.QuoteAuditLogEntity
uses rateengine.model.PolicyRiskProfile
uses org.hibernate.Session
uses org.hibernate.Transaction
uses java.math.BigDecimal
uses java.sql.Timestamp
uses java.util.ArrayList
uses javax.persistence.criteria.Expression
uses javax.persistence.criteria.Predicate

class QuoteAuditHandler {

  private static final var CLEANUP_FALLBACK_TERRITORY : String = "99999"

  public static function persistQuote(profile : PolicyRiskProfile, finalPremium : BigDecimal) {
    var effectivePremium = finalPremium != null ? finalPremium : BigDecimal.ZERO
    var session : Session = null
    var tx : Transaction = null

    try {
      session = HibernateSessionManager.openSession()
      tx = session.beginTransaction()

      var entity = new QuoteAuditLogEntity()
      entity.TerritoryCode = profile.TerritoryCode
      entity.DriverAge = profile.DriverAge
      entity.VehicleSymbol = profile.VehicleSymbol
      entity.MajorViolations = profile.MajorViolations
      entity.MinorViolations = profile.MinorViolations
      entity.UnderwritingTier = profile.UnderwritingTier
      entity.FinalPremium = effectivePremium
      entity.CreatedAt = new Timestamp(System.currentTimeMillis())

      session.persist(entity)
      tx.commit()
      print("[DB] Quote persisted to PostgreSQL audit log.")
    } catch (e : Exception) {
      if (tx != null and tx.isActive()) {
        try {
          tx.rollback()
        } catch (rbEx : Exception) {}
      }
      print("[DB ERROR] Failed to persist quote: " + e.getMessage())
    } finally {
      if (session != null and session.isOpen()) {
        try {
          session.close()
        } catch (cEx : Exception) {}
      }
    }
  }

  public static function cleanupQuoteAuditLog(
      testRunStart : Timestamp,
      testRunEnd : Timestamp,
      testPremiums : BigDecimal[]
  ) {
    var session : Session = null
    var tx : Transaction = null

    try {
      session = HibernateSessionManager.openSession()
      tx = session.beginTransaction()

      var cb = session.getCriteriaBuilder()
      var cd = cb.createCriteriaDelete(QuoteAuditLogEntity)
      var root = cd.from(QuoteAuditLogEntity)

      var territoryExpr = root.get("territoryCode") as Expression<String>
      var createdAtExpr = root.get("createdAt") as Expression<Timestamp>
      var finalPremiumExpr = root.get("finalPremium") as Expression<BigDecimal>

      var fallbackPredicate = cb.equal(territoryExpr, CLEANUP_FALLBACK_TERRITORY)
      var wherePredicate : Predicate = fallbackPredicate

      var hasPremiums = testPremiums != null and testPremiums.length > 0
      if (hasPremiums) {
        var premiumList = new ArrayList<BigDecimal>()
        for (i in 0..|testPremiums.length) {
          premiumList.add(testPremiums[i])
        }

        var startPred = cb.greaterThanOrEqualTo(createdAtExpr, testRunStart)
        var endPred = cb.lessThanOrEqualTo(createdAtExpr, testRunEnd)
        var inPred = finalPremiumExpr.in(premiumList)

        var windowAndPremiums = cb.and(cb.and(startPred, endPred), inPred)
        wherePredicate = cb.or(fallbackPredicate, windowAndPremiums)
      }

      cd.where(wherePredicate)

      var deletedCount = session.createQuery(cd).executeUpdate()
      tx.commit()
      print("[DB] Cleaned up ${deletedCount} test row(s) from quote_audit_log.")
    } catch (e : Exception) {
      if (tx != null and tx.isActive()) {
        try {
          tx.rollback()
        } catch (rbEx : Exception) {}
      }
      print("[DB ERROR] Failed to clean up quote_audit_log: " + e.getMessage())
    } finally {
      if (session != null and session.isOpen()) {
        try {
          session.close()
        } catch (cEx : Exception) {}
      }
    }
  }
}