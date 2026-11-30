uses rateengine.db.DatabaseManager
uses rateengine.model.PolicyRiskProfile
uses java.math.BigDecimal
uses java.sql.Timestamp

print("=== Testing PostgreSQL JDBC Connection & Rating Data ===")

var runStart = new Timestamp(System.currentTimeMillis() - 1000L)
var samplePremiums : BigDecimal[] = {
  new BigDecimal("1150.00"),
  new BigDecimal("2850.00")
}

try {
  // 1. Verify raw JDBC connectivity
  using (var conn = DatabaseManager.getConnection()) {
    print("[1] Connected to PostgreSQL: ${conn.MetaData.DatabaseProductName} ${conn.MetaData.DatabaseProductVersion}")
  }

  // 2. Verify territory base rate lookup
  var collisionBase = DatabaseManager.fetchBaseLossCost("68123", "COLLISION")
  var liabilityBase = DatabaseManager.fetchBaseLossCost("68123", "LIABILITY")
  print("[2] Territory 68123 Base Rates -> Collision: ${collisionBase}, Liability: ${liabilityBase}")

  // 3. Verify age, symbol, and violation factors
  var ageFactor = DatabaseManager.fetchAgeFactor(24)
  var symbolFactor = DatabaseManager.fetchVehicleSymbolFactor(12)
  var minorSurcharge = DatabaseManager.fetchViolationSurcharge("MINOR")
  var majorSurcharge = DatabaseManager.fetchViolationSurcharge("MAJOR")
  print("[3] Factors -> Age(24): ${ageFactor}, Symbol(12): ${symbolFactor}, Minor: ${minorSurcharge}, Major: ${majorSurcharge}")

  // 4. Verify system parameter lookup
  var highRiskMult = DatabaseManager.fetchSystemParameter("HIGH_RISK_SURCHARGE_MULTIPLIER")
  print("[4] System Parameter HIGH_RISK_SURCHARGE_MULTIPLIER: ${highRiskMult}")

  // 5. Persist sample quotes using BigDecimal premiums
  var cleanDriver = new PolicyRiskProfile()
  cleanDriver.TerritoryCode = "68123"
  cleanDriver.DriverAge = 35
  cleanDriver.VehicleSymbol = 10
  cleanDriver.MajorViolations = 0
  cleanDriver.MinorViolations = 0
  cleanDriver.AtFaultAccidents = 0
  DatabaseManager.persistQuote(cleanDriver, samplePremiums[0])

  var highRiskDriver = new PolicyRiskProfile()
  highRiskDriver.TerritoryCode = "68123"
  highRiskDriver.DriverAge = 19
  highRiskDriver.VehicleSymbol = 15
  highRiskDriver.MajorViolations = 1
  highRiskDriver.MinorViolations = 2
  highRiskDriver.AtFaultAccidents = 1
  DatabaseManager.persistQuote(highRiskDriver, samplePremiums[1])
  print("[5] Persisted 2 sample quotes to quote_audit_log")

  // 6. Verify quote_audit_log row count and recent entries
  using (var conn = DatabaseManager.getConnection(),
         var stmt = conn.prepareStatement("SELECT COUNT(*) FROM quote_audit_log WHERE created_at >= ?"),
         var latestStmt = conn.prepareStatement(
           "SELECT territory_code, driver_age, underwriting_tier, final_premium " +
           "FROM quote_audit_log WHERE created_at >= ? ORDER BY id DESC LIMIT 5"
         )) {
    stmt.setTimestamp(1, runStart)
    using (var rs = stmt.executeQuery()) {
      if (rs.next()) {
        print("[6] Verified quote_audit_log count for this run: ${rs.getInt(1)}")
      }
    }

    latestStmt.setTimestamp(1, runStart)
    using (var rs = latestStmt.executeQuery()) {
      while (rs.next()) {
        print("    -> Territory=${rs.getString(1)}, Age=${rs.getInt(2)}, Tier=${rs.getString(3)}, Premium=${rs.getBigDecimal(4)}")
      }
    }
  }
} finally {
  var runEnd = new Timestamp(System.currentTimeMillis() + 1000L)
  DatabaseManager.cleanupQuoteAuditLog(runStart, runEnd, samplePremiums)
}

print("=== TestDB.gsp completed successfully ===")