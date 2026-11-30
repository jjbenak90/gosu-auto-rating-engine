package rateengine.db.handlers

uses rateengine.db.DatabaseManager
uses rateengine.model.PolicyRiskProfile
uses java.math.BigDecimal
uses java.sql.Connection
uses java.sql.PreparedStatement
uses java.sql.ResultSet
uses java.sql.Timestamp
uses java.util.ArrayList

class QuoteAuditHandler {

  private static final var AUDIT_TERRITORY_INDEX : int = 1
  private static final var AUDIT_AGE_INDEX : int = 2
  private static final var AUDIT_SYMBOL_INDEX : int = 3
  private static final var AUDIT_MAJOR_VIOLATIONS_INDEX : int = 4
  private static final var AUDIT_MINOR_VIOLATIONS_INDEX : int = 5
  private static final var AUDIT_TIER_INDEX : int = 6
  private static final var AUDIT_PREMIUM_INDEX : int = 7
  private static final var AUDIT_CREATED_AT_INDEX : int = 8

  private static final var CLEANUP_FALLBACK_TERRITORY : String = "99999"
  private static final var CLEANUP_TERRITORY_INDEX : int = 1
  private static final var CLEANUP_MIN_BOUND_INDEX : int = 2
  private static final var CLEANUP_MAX_BOUND_INDEX : int = 3
  private static final var CLEANUP_PREMIUM_START_INDEX : int = 4

  public static function persistQuote(profile : PolicyRiskProfile, finalPremium : BigDecimal) {
    var conn : Connection = null
    var stmt : PreparedStatement = null
    var effectivePremium = finalPremium != null ? finalPremium : BigDecimal.ZERO

    try {
      conn = DatabaseManager.getConnection()
      var sql = "INSERT INTO quote_audit_log (" +
          "territory_code, driver_age, vehicle_symbol, major_violations, minor_violations, " +
          "underwriting_tier, final_premium, created_at" +
          ") VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
      stmt = conn.prepareStatement(sql)
      stmt.setString(AUDIT_TERRITORY_INDEX, profile.TerritoryCode)
      stmt.setInt(AUDIT_AGE_INDEX, profile.DriverAge)
      stmt.setInt(AUDIT_SYMBOL_INDEX, profile.VehicleSymbol)
      stmt.setInt(AUDIT_MAJOR_VIOLATIONS_INDEX, profile.MajorViolations)
      stmt.setInt(AUDIT_MINOR_VIOLATIONS_INDEX, profile.MinorViolations)
      stmt.setString(AUDIT_TIER_INDEX, profile.UnderwritingTier)
      stmt.setBigDecimal(AUDIT_PREMIUM_INDEX, effectivePremium)
      stmt.setTimestamp(AUDIT_CREATED_AT_INDEX, new Timestamp(System.currentTimeMillis()))
      stmt.executeUpdate()
      print("[DB] Quote persisted to PostgreSQL audit log.")
    } catch (e : Exception) {
      print("[DB ERROR] Failed to persist quote: " + e.getMessage())
    } finally {
      DatabaseManager.closeQuietly(null as ResultSet, stmt, conn)
    }
  }

  public static function cleanupQuoteAuditLog(
      testRunStart : Timestamp,
      testRunEnd : Timestamp,
      testPremiums : BigDecimal[]
  ) {
    var conn : Connection = null
    var stmt : PreparedStatement = null

    try {
      conn = DatabaseManager.getConnection()
      var hasPremiums = testPremiums != null and testPremiums.length > 0
      var sql = "DELETE FROM quote_audit_log WHERE territory_code = ?"
      if (hasPremiums) {
        var placeholders = new ArrayList<String>()
        for (i in 0..|testPremiums.length) {
          placeholders.add("?")
        }
        sql = sql + " OR (created_at >= ? AND created_at <= ? AND final_premium IN (${placeholders.join(", ")}))"
      }

      stmt = conn.prepareStatement(sql)
      stmt.setString(CLEANUP_TERRITORY_INDEX, CLEANUP_FALLBACK_TERRITORY)

      if (hasPremiums) {
        stmt.setTimestamp(CLEANUP_MIN_BOUND_INDEX, testRunStart)
        stmt.setTimestamp(CLEANUP_MAX_BOUND_INDEX, testRunEnd)
        for (i in 0..|testPremiums.length) {
          stmt.setBigDecimal(CLEANUP_PREMIUM_START_INDEX + i, testPremiums[i])
        }
      }

      var deletedCount = stmt.executeUpdate()
      print("[DB] Cleaned up ${deletedCount} test row(s) from quote_audit_log.")
    } catch (e : Exception) {
      print("[DB ERROR] Failed to clean up quote_audit_log: " + e.getMessage())
    } finally {
      DatabaseManager.closeQuietly(null as ResultSet, stmt, conn)
    }
  }
}