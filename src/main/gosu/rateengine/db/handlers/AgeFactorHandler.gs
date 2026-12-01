package rateengine.db.handlers

uses rateengine.db.hibernate.HibernateSessionManager
uses rateengine.db.hibernate.AgeFactorEntity
uses org.hibernate.Session
uses org.hibernate.Transaction
uses java.math.BigDecimal
uses java.sql.Date
uses java.util.ArrayList
uses javax.persistence.criteria.Expression
uses javax.persistence.criteria.Order
uses javax.persistence.criteria.Predicate

class AgeFactorHandler {

  private static final var DEFAULT_UNIT_FACTOR : BigDecimal = BigDecimal.ONE

  public static function getAgeFactor(age : int) : BigDecimal {
    return getAgeFactor(age, new java.util.Date())
  }

  public static function getAgeFactor(age : int, ratingDate : java.util.Date) : BigDecimal {
    var effectiveDate = ratingDate != null ? ratingDate : new java.util.Date()
    var session : Session = null
    var tx : Transaction = null
    var factor = DEFAULT_UNIT_FACTOR

    try {
      var sqlDate = new Date(effectiveDate.Time)

      session = HibernateSessionManager.openSession()
      session.setDefaultReadOnly(true)
      tx = session.beginTransaction()

      var cb = session.getCriteriaBuilder()
      var cq = cb.createQuery(BigDecimal)
      var root = cq.from(AgeFactorEntity)

      var minAgeExpr = root.get("minAge") as Expression<Integer>
      var maxAgeExpr = root.get("maxAge") as Expression<Integer>
      var factorExpr = root.get("factor") as Expression<BigDecimal>
      var effectiveDateExpr = root.get("effectiveDate") as Expression<Date>
      var expirationDateExpr = root.get("expirationDate") as Expression<Date>

      var predicates = new ArrayList<Predicate>()
      predicates.add(cb.lessThanOrEqualTo(minAgeExpr, age))
      predicates.add(cb.greaterThanOrEqualTo(maxAgeExpr, age))
      predicates.add(cb.lessThanOrEqualTo(effectiveDateExpr, sqlDate))
      predicates.add(
          cb.or(
              cb.isNull(expirationDateExpr),
              cb.greaterThan(expirationDateExpr, sqlDate)
          )
      )

      var orders = new Order[] { cb.desc(effectiveDateExpr) }

      cq.select(factorExpr)
        .where(predicates.toArray(new Predicate[predicates.size()]))
        .orderBy(orders)

      var query = session.createQuery(cq)
      query.setMaxResults(1)

      var results = query.getResultList()
      tx.commit()

      if (results != null and not results.Empty and results.get(0) != null) {
        factor = results.get(0)
      } else {
        factor = SystemParameterHandler.getParameter(SystemParameterHandler.PARAM_DEFAULT_FACTOR, effectiveDate)
      }
    } catch (e : Exception) {
      if (tx != null and tx.isActive()) {
        try {
          tx.rollback()
        } catch (rbEx : Exception) {}
      }
      print("[DB ERROR] Failed to fetch age factor for age ${age} on${effectiveDate}: " + e.getMessage())
    } finally {
      if (session != null and session.isOpen()) {
        try {
          session.close()
        } catch (cEx : Exception) {}
      }
    }

    return factor
  }
}