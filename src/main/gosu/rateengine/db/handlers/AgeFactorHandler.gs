package rateengine.db.handlers

uses rateengine.db.DatabaseManager
uses java.math.BigDecimal
uses java.sql.Connection
uses java.sql.PreparedStatement
uses java.sql.ResultSet
uses java.util.Date

class AgeFactorHandler {

  private static final var DEFAULT_UNIT_FACTOR : BigDecimal = BigDecimal.ONE

  private static final var SQL_AGE_MIN_INDEX : int = 1
  private static final var SQL_AGE_MAX_INDEX : int = 2
  private static final var SQL_AGE_DATE_START_INDEX : int = 3
  private static final var SQL_AGE_DATE_END_INDEX : int = 4

  public static function getAgeFactor(age : int) : BigDecimal {
    return getAgeFactor(age, new Date())
  }

  public static function getAgeFactor(age : int, ratingDate : Date) : BigDecimal {
    var effectiveDate = ratingDate != null ? ratingDate : new Date()
    var conn : Connection = null
    var stmt : PreparedStatement = null
    var rs : ResultSet = null
    var factor = DEFAULT_UNIT_FACTOR

    try {
      conn = DatabaseManager.getConnection()
      var sql = "SELECT factor FROM age_factors " +
          "WHERE min_age <= ? AND max_age >= ? " +
          "AND effective_date <= ? " +
          "AND (expiration_date IS NULL OR ? < expiration_date) " +
          "ORDER BY effective_date DESC LIMIT 1"
      stmt = conn.prepareStatement(sql)
      stmt.setInt(SQL_AGE_MIN_INDEX, age)
      stmt.setInt(SQL_AGE_MAX_INDEX, age)
      var sqlDate = new java.sql.Date(effectiveDate.Time)
      stmt.setDate(SQL_AGE_DATE_START_INDEX, sqlDate)
      stmt.setDate(SQL_AGE_DATE_END_INDEX, sqlDate)
      rs = stmt.executeQuery()
      if (rs.next()) {
        var bd = rs.getBigDecimal("factor")
        factor = bd != null ? bd : SystemParameterHandler.getParameter(SystemParameterHandler.PARAM_DEFAULT_FACTOR, effectiveDate)
      } else {
        factor = SystemParameterHandler.getParameter(SystemParameterHandler.PARAM_DEFAULT_FACTOR, effectiveDate)
      }
    } catch (e : Exception) {
      print("[DB ERROR] Failed to fetch age factor for age ${age} on${effectiveDate}: " + e.getMessage())
    } finally {
      DatabaseManager.closeQuietly(rs, stmt, conn)
    }

    return factor
  }
}