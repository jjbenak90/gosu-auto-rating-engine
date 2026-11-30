package rateengine.db.handlers

uses rateengine.db.DatabaseManager
uses java.math.BigDecimal
uses java.sql.Connection
uses java.sql.PreparedStatement
uses java.sql.ResultSet
uses java.util.Date

class ViolationFactorHandler {

  private static final var DEFAULT_FALLBACK_VALUE : BigDecimal = BigDecimal.ZERO

  private static final var SQL_VIOLATION_TYPE_INDEX : int = 1
  private static final var SQL_VIOLATION_DATE_START_INDEX : int = 2
  private static final var SQL_VIOLATION_DATE_END_INDEX : int = 3

  public static function getViolationSurcharge(violationType : String) : BigDecimal {
    return getViolationSurcharge(violationType, new Date())
  }

  public static function getViolationSurcharge(violationType : String, ratingDate : Date) : BigDecimal {
    var effectiveDate = ratingDate != null ? ratingDate : new Date()
    var conn : Connection = null
    var stmt : PreparedStatement = null
    var rs : ResultSet = null
    var surcharge = DEFAULT_FALLBACK_VALUE

    try {
      conn = DatabaseManager.getConnection()
      var sql = "SELECT surcharge_amount FROM violation_factors " +
          "WHERE violation_type = ? " +
          "AND effective_date <= ? " +
          "AND (expiration_date IS NULL OR ? < expiration_date) " +
          "ORDER BY effective_date DESC LIMIT 1"
      stmt = conn.prepareStatement(sql)
      stmt.setString(SQL_VIOLATION_TYPE_INDEX, violationType)
      var sqlDate = new java.sql.Date(effectiveDate.Time)
      stmt.setDate(SQL_VIOLATION_DATE_START_INDEX, sqlDate)
      stmt.setDate(SQL_VIOLATION_DATE_END_INDEX, sqlDate)
      rs = stmt.executeQuery()
      if (rs.next()) {
        var bd = rs.getBigDecimal("surcharge_amount")
        surcharge = bd != null ? bd : SystemParameterHandler.getParameter(SystemParameterHandler.PARAM_DEFAULT_SURCHARGE, effectiveDate)
      } else {
        surcharge = SystemParameterHandler.getParameter(SystemParameterHandler.PARAM_DEFAULT_SURCHARGE, effectiveDate)
      }
    } catch (e : Exception) {
      print("[DB ERROR] Failed to fetch violation surcharge for ${violationType} on ${effectiveDate}: " + e.getMessage())
    } finally {
      DatabaseManager.closeQuietly(rs, stmt, conn)
    }

    return surcharge
  }
}