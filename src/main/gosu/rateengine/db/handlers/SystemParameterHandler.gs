package rateengine.db.handlers

uses rateengine.db.hibernate.HibernateSessionManager
uses rateengine.db.hibernate.SystemParameterEntity
uses org.hibernate.Session
uses org.hibernate.Transaction
uses java.math.BigDecimal
uses java.sql.Date
uses java.util.ArrayList
uses javax.persistence.criteria.Expression
uses javax.persistence.criteria.Order
uses javax.persistence.criteria.Predicate

class SystemParameterHandler {

  public static final var PARAM_HIGH_RISK_SURCHARGE_MULTIPLIER : String = "HIGH_RISK_SURCHARGE_MULTIPLIER"
  public static final var PARAM_PREFERRED_SURCHARGE_MULTIPLIER : String = "PREFERRED_SURCHARGE_MULTIPLIER"
  public static final var PARAM_STANDARD_SURCHARGE_MULTIPLIER : String = "STANDARD_SURCHARGE_MULTIPLIER"
  public static final var PARAM_DEFAULT_BASE_RATE : String = "DEFAULT_BASE_RATE"
  public static final var PARAM_DEFAULT_FACTOR : String = "DEFAULT_FACTOR"
  public static final var PARAM_DEFAULT_SURCHARGE : String = "DEFAULT_SURCHARGE"

  public static function getParameter(paramKey : String, effectiveDate : java.util.Date) : BigDecimal {
    return getDecimalParameter(paramKey, effectiveDate, null)
  }

  public static function getDecimalParameter(
      paramKey : String,
      effectiveDate : java.util.Date,
      defaultValue : BigDecimal
  ) : BigDecimal {
    var session : Session = null
    var tx : Transaction = null

    try {
      var sqlEffDate = toSqlDate(effectiveDate)

      session = HibernateSessionManager.openSession()
      session.setDefaultReadOnly(true)
      tx = session.beginTransaction()

      var cb = session.getCriteriaBuilder()
      var cq = cb.createQuery(BigDecimal)
      var root = cq.from(SystemParameterEntity)

      var paramKeyExpr = root.get("paramKey") as Expression<String>
      var paramValueExpr = root.get("paramValue") as Expression<BigDecimal>
      var effectiveDateExpr = root.get("effectiveDate") as Expression<Date>
      var expirationDateExpr = root.get("expirationDate") as Expression<Date>

      var predicates = new ArrayList<Predicate>()
      predicates.add(cb.equal(paramKeyExpr, paramKey))
      if (sqlEffDate != null) {
        predicates.add(cb.lessThanOrEqualTo(effectiveDateExpr, sqlEffDate))
        predicates.add(
            cb.or(
                cb.isNull(expirationDateExpr),
                cb.greaterThan(expirationDateExpr, sqlEffDate)
            )
        )
      }

      var orders = new Order[] { cb.desc(effectiveDateExpr) }

      cq.select(paramValueExpr)
        .where(predicates.toArray(new Predicate[predicates.size()]))
        .orderBy(orders)

      var query = session.createQuery(cq)
      query.setMaxResults(1)

      var results = query.getResultList()
      tx.commit()

      if (results != null and not results.Empty and results.get(0) != null) {
        return results.get(0)
      }
      return defaultValue
    } catch (e : Exception) {
      if (tx != null and tx.isActive()) {
        try {
          tx.rollback()
        } catch (rbEx : Exception) {}
      }
      print("[DB ERROR] Failed to query system_parameters for '${paramKey}': " + e.getMessage())
      return defaultValue
    } finally {
      if (session != null and session.isOpen()) {
        try {
          session.close()
        } catch (cEx : Exception) {}
      }
    }
  }

  private static function toSqlDate(d : java.util.Date) : Date {
    if (d == null) {
      return null
    }
    if (d typeis Date) {
      return d
    }
    return new Date(d.getTime())
  }
}