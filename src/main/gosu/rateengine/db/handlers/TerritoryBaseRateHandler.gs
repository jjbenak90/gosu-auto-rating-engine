package rateengine.db.handlers

uses rateengine.db.hibernate.HibernateSessionManager
uses rateengine.db.hibernate.TerritoryBaseRateEntity
uses org.hibernate.Session
uses org.hibernate.Transaction
uses java.math.BigDecimal
uses java.sql.Date
uses java.util.ArrayList
uses javax.persistence.criteria.Expression
uses javax.persistence.criteria.Order
uses javax.persistence.criteria.Predicate

class TerritoryBaseRateHandler {

  private static final var DEFAULT_FALLBACK_VALUE : BigDecimal = BigDecimal.ZERO

  public static function getBaseLossCost(territoryCode : String, coverageType : String) : BigDecimal {
    return getBaseLossCost(territoryCode, coverageType, new java.util.Date())
  }

  public static function getBaseLossCost(
      territoryCode : String,
      coverageType : String,
      ratingDate : java.util.Date
  ) : BigDecimal {
    var effectiveDate = ratingDate != null ? ratingDate : new java.util.Date()
    var session : Session = null
    var tx : Transaction = null
    var rate = DEFAULT_FALLBACK_VALUE

    try {
      var sqlDate = new Date(effectiveDate.Time)

      session = HibernateSessionManager.openSession()
      session.setDefaultReadOnly(true)
      tx = session.beginTransaction()

      var cb = session.getCriteriaBuilder()
      var cq = cb.createQuery(BigDecimal)
      var root = cq.from(TerritoryBaseRateEntity)

      var territoryExpr = root.get("territoryCode") as Expression<String>
      var coverageTypeExpr = root.get("coverageType") as Expression<String>
      var baseLossCostExpr = root.get("baseLossCost") as Expression<BigDecimal>
      var effectiveDateExpr = root.get("effectiveDate") as Expression<Date>
      var expirationDateExpr = root.get("expirationDate") as Expression<Date>

      var predicates = new ArrayList<Predicate>()
      predicates.add(cb.equal(territoryExpr, territoryCode))
      predicates.add(cb.equal(coverageTypeExpr, coverageType))
      predicates.add(cb.lessThanOrEqualTo(effectiveDateExpr, sqlDate))
      predicates.add(
          cb.or(
              cb.isNull(expirationDateExpr),
              cb.greaterThan(expirationDateExpr, sqlDate)
          )
      )

      var orders = new Order[] { cb.desc(effectiveDateExpr) }

      cq.select(baseLossCostExpr)
        .where(predicates.toArray(new Predicate[predicates.size()]))
        .orderBy(orders)

      var query = session.createQuery(cq)
      query.setMaxResults(1)

      var results = query.getResultList()
      tx.commit()

      if (results != null and not results.Empty and results.get(0) != null) {
        rate = results.get(0)
      } else {
        rate = SystemParameterHandler.getParameter(SystemParameterHandler.PARAM_DEFAULT_BASE_RATE, effectiveDate)
      }
    } catch (e : Exception) {
      if (tx != null and tx.isActive()) {
        try {
          tx.rollback()
        } catch (rbEx : Exception) {}
      }
      print("[DB ERROR] Failed to fetch base loss cost for ${territoryCode}/${coverageType} on ${effectiveDate}: " + e.getMessage())
    } finally {
      if (session != null and session.isOpen()) {
        try {
          session.close()
        } catch (cEx : Exception) {}
      }
    }

    return rate
  }
}