package rateengine.db.handlers

uses rateengine.db.hibernate.HibernateSessionManager
uses rateengine.db.hibernate.QuoteAuditLogEntity
uses rateengine.model.PolicyRiskProfile
uses org.hibernate.Session
uses org.hibernate.Transaction
uses java.math.BigDecimal
uses java.sql.Timestamp
uses java.util.ArrayList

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

      var hasPremiums = testPremiums != null and testPremiums.length > 0
      var hql = "DELETE FROM QuoteAuditLogEntity q WHERE q.territoryCode = :fallbackTerritory"
      if (hasPremiums) {
        hql = hql + " OR (q.createdAt >= :runStart AND q.createdAt <= :runEnd AND q.finalPremium IN (:premiums))"
      }

      var query = session.createQuery(hql)
      query.setParameter("fallbackTerritory", CLEANUP_FALLBACK_TERRITORY)

      if (hasPremiums) {
        var premiumList = new ArrayList<BigDecimal>()
        for (i in 0..|testPremiums.length) {
          premiumList.add(testPremiums[i])
        }
        query.setParameter("runStart", testRunStart)
        query.setParameter("runEnd", testRunEnd)
        query.setParameterList("premiums", premiumList)
      }

      var deletedCount = query.executeUpdate()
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