package rateengine.db.handlers

uses rateengine.db.DatabaseManager
uses java.math.BigDecimal
uses java.sql.Connection
uses java.sql.PreparedStatement
uses java.sql.ResultSet
uses java.util.Date

class VehicleSymbolFactorHandler {

  private static final var DEFAULT_UNIT_FACTOR : BigDecimal = BigDecimal.ONE

  private static final var SQL_SYMBOL_INDEX : int = 1
  private static final var SQL_SYMBOL_DATE_START_INDEX : int = 2
  private static final var SQL_SYMBOL_DATE_END_INDEX : int = 3

  public static function getVehicleSymbolFactor(symbol : int) : BigDecimal {
    return getVehicleSymbolFactor(symbol, new Date())
  }

  public static function getVehicleSymbolFactor(symbol : int, ratingDate : Date) : BigDecimal {
    var effectiveDate = ratingDate != null ? ratingDate : new Date()
    var conn : Connection = null
    var stmt : PreparedStatement = null
    var rs : ResultSet = null
    var factor = DEFAULT_UNIT_FACTOR

    try {
      conn = DatabaseManager.getConnection()
      var sql = "SELECT factor FROM vehicle_symbol_factors " +
          "WHERE symbol = ? " +
          "AND effective_date <= ? " +
          "AND (expiration_date IS NULL OR ? < expiration_date) " +
          "ORDER BY effective_date DESC LIMIT 1"
      stmt = conn.prepareStatement(sql)
      stmt.setInt(SQL_SYMBOL_INDEX, symbol)
      var sqlDate = new java.sql.Date(effectiveDate.Time)
      stmt.setDate(SQL_SYMBOL_DATE_START_INDEX, sqlDate)
      stmt.setDate(SQL_SYMBOL_DATE_END_INDEX, sqlDate)
      rs = stmt.executeQuery()
      if (rs.next()) {
        var bd = rs.getBigDecimal("factor")
        factor = bd != null ? bd : SystemParameterHandler.getParameter(SystemParameterHandler.PARAM_DEFAULT_FACTOR, effectiveDate)
      } else {
        factor = SystemParameterHandler.getParameter(SystemParameterHandler.PARAM_DEFAULT_FACTOR, effectiveDate)
      }
    } catch (e : Exception) {
      print("[DB ERROR] Failed to fetch vehicle symbol factor for ${symbol} on ${effectiveDate}: " + e.getMessage())
    } finally {
      DatabaseManager.closeQuietly(rs, stmt, conn)
    }

    return factor
  }
}