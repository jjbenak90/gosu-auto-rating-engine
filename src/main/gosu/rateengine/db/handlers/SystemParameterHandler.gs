package rateengine.db.handlers

uses rateengine.db.DatabaseManager
uses java.math.BigDecimal
uses java.sql.Connection
uses java.sql.PreparedStatement
uses java.sql.ResultSet
uses java.util.Date

class SystemParameterHandler {

  public static final var PARAM_DEFAULT_BASE_RATE : String = "DEFAULT_BASE_RATE"
  public static final var PARAM_DEFAULT_FACTOR : String = "DEFAULT_FACTOR"
  public static final var PARAM_DEFAULT_SURCHARGE : String = "DEFAULT_SURCHARGE"
  public static final var PARAM_HIGH_RISK_SURCHARGE_MULTIPLIER : String = "HIGH_RISK_SURCHARGE_MULTIPLIER"
  public static final var PARAM_STANDARD_SURCHARGE_MULTIPLIER : String = "STANDARD_SURCHARGE_MULTIPLIER"
  public static final var PARAM_PREFERRED_SURCHARGE_MULTIPLIER : String = "PREFERRED_SURCHARGE_MULTIPLIER"

  private static final var DEFAULT_FALLBACK_VALUE : BigDecimal = BigDecimal.ZERO

  private static final var SQL_PARAM_KEY_INDEX : int = 1
  private static final var SQL_PARAM_DATE_START_INDEX : int = 2
  private static final var SQL_PARAM_DATE_END_INDEX : int = 3

  public static function getParameter(paramKey : String) : BigDecimal {
    return getParameter(paramKey, new Date())
  }

  public static function getParameter(paramKey : String, ratingDate : Date) : BigDecimal {
    var effectiveDate = ratingDate != null ? ratingDate : new Date()
    var conn : Connection = null
    var stmt : PreparedStatement = null
    var rs : ResultSet = null
    var value = DEFAULT_FALLBACK_VALUE

    try {
      conn = DatabaseManager.getConnection()
      var sql = "SELECT param_value FROM system_parameters " +
          "WHERE param_key = ? " +
          "AND effective_date <= ? " +
          "AND (expiration_date IS NULL OR ? < expiration_date) " +
          "ORDER BY effective_date DESC LIMIT 1"
      stmt = conn.prepareStatement(sql)
      stmt.setString(SQL_PARAM_KEY_INDEX, paramKey)
      var sqlDate = new java.sql.Date(effectiveDate.Time)
      stmt.setDate(SQL_PARAM_DATE_START_INDEX, sqlDate)
      stmt.setDate(SQL_PARAM_DATE_END_INDEX, sqlDate)
      rs = stmt.executeQuery()
      if (rs.next()) {
        var bd = rs.getBigDecimal("param_value")
        if (bd != null) {
          value = bd
        }
      }
    } catch (e : Exception) {
      print("[DB ERROR] Failed to fetch system parameter ${paramKey} for date ${effectiveDate}: " + e.getMessage())
    } finally {
      DatabaseManager.closeQuietly(rs, stmt, conn)
    }

    return value
  }
}