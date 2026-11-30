package rateengine.db.handlers

uses rateengine.db.DatabaseManager
uses java.math.BigDecimal
uses java.sql.Connection
uses java.sql.PreparedStatement
uses java.sql.ResultSet
uses java.util.Date

class TerritoryBaseRateHandler {

  private static final var DEFAULT_FALLBACK_VALUE : BigDecimal = BigDecimal.ZERO

  private static final var SQL_TERRITORY_INDEX : int = 1
  private static final var SQL_COVERAGE_INDEX : int = 2
  private static final var SQL_BASE_RATE_DATE_START_INDEX : int = 3
  private static final var SQL_BASE_RATE_DATE_END_INDEX : int = 4

  public static function getBaseLossCost(territoryCode : String, coverageType : String) : BigDecimal {
    return getBaseLossCost(territoryCode, coverageType, new Date())
  }

  public static function getBaseLossCost(territoryCode : String, coverageType : String, ratingDate : Date) : BigDecimal {
    var effectiveDate = ratingDate != null ? ratingDate : new Date()
    var conn : Connection = null
    var stmt : PreparedStatement = null
    var rs : ResultSet = null
    var rate = DEFAULT_FALLBACK_VALUE

    try {
      conn = DatabaseManager.getConnection()
      var sql = "SELECT base_loss_cost FROM territory_base_rates " +
          "WHERE territory_code = ? AND coverage_type = ? " +
          "AND effective_date <= ? " +
          "AND (expiration_date IS NULL OR ? < expiration_date) " +
          "ORDER BY effective_date DESC LIMIT 1"
      stmt = conn.prepareStatement(sql)
      stmt.setString(SQL_TERRITORY_INDEX, territoryCode)
      stmt.setString(SQL_COVERAGE_INDEX, coverageType)
      var sqlDate = new java.sql.Date(effectiveDate.Time)
      stmt.setDate(SQL_BASE_RATE_DATE_START_INDEX, sqlDate)
      stmt.setDate(SQL_BASE_RATE_DATE_END_INDEX, sqlDate)
      rs = stmt.executeQuery()
      if (rs.next()) {
        var bd = rs.getBigDecimal("base_loss_cost")
        rate = bd != null ? bd : SystemParameterHandler.getParameter(SystemParameterHandler.PARAM_DEFAULT_BASE_RATE, effectiveDate)
      } else {
        rate = SystemParameterHandler.getParameter(SystemParameterHandler.PARAM_DEFAULT_BASE_RATE, effectiveDate)
      }
    } catch (e : Exception) {
      print("[DB ERROR] Failed to fetch base loss cost for ${territoryCode}/${coverageType} on ${effectiveDate}: " + e.getMessage())
    } finally {
      DatabaseManager.closeQuietly(rs, stmt, conn)
    }

    return rate
  }
}