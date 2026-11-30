package rateengine.db

uses rateengine.db.handlers.AgeFactorHandler
uses rateengine.db.handlers.QuoteAuditHandler
uses rateengine.db.handlers.SystemParameterHandler
uses rateengine.db.handlers.TerritoryBaseRateHandler
uses rateengine.db.handlers.VehicleSymbolFactorHandler
uses rateengine.db.handlers.ViolationFactorHandler
uses rateengine.model.PolicyRiskProfile
uses rateengine.rules.UnderwritingRuleEvaluator
uses java.math.BigDecimal
uses java.sql.Connection
uses java.sql.DriverManager
uses java.sql.PreparedStatement
uses java.sql.ResultSet
uses java.sql.SQLException
uses java.sql.Timestamp
uses java.util.Date
uses java.util.Properties

class DatabaseManager {

  private static final var DEFAULT_DB_URL : String = "jdbc:postgresql://localhost:5432/auto_rating_db"
  private static final var DEFAULT_DB_USER : String = "postgres"

  private static final var PROP_DB_URL : String = "rating.db.url"
  private static final var PROP_DB_USER : String = "rating.db.user"
  private static final var PROP_DB_PASSWORD : String = "rating.db.password"

  private static final var ENV_DB_URL : String = "RATING_DB_URL"
  private static final var ENV_DB_USER : String = "RATING_DB_USER"
  private static final var ENV_DB_PASSWORD : String = "RATING_DB_PASSWORD"

  private static function resolveConfig(propKey : String, envKey : String, fallback : String) : String {
    var sysProp = System.getProperty(propKey)
    if (sysProp != null and sysProp.trim().length > 0) {
      return sysProp.trim()
    }
    var envVal = System.getenv(envKey)
    if (envVal != null and envVal.trim().length > 0) {
      return envVal.trim()
    }
    return fallback
  }

  public static function getConnection() : Connection {
      var url = resolveConfig(PROP_DB_URL, ENV_DB_URL, DEFAULT_DB_URL)
      var user = resolveConfig(PROP_DB_USER, ENV_DB_USER, DEFAULT_DB_USER)
      var password = resolveConfig(PROP_DB_PASSWORD, ENV_DB_PASSWORD, null)

      if (password == null or password.trim().length == 0) {
        throw new RuntimeException("Missing required database password: set ${ENV_DB_PASSWORD} or ${PROP_DB_PASSWORD}")
      }

      try {
        Class.forName("org.postgresql.Driver")
        var props = new Properties()
        props.setProperty("user", user)
        props.setProperty("password", password)
        return DriverManager.getConnection(url, props)
      } catch (e : ClassNotFoundException) {
        throw new RuntimeException("PostgreSQL JDBC Driver not found on classpath", e)
      } catch (e : SQLException) {
        throw new RuntimeException("Failed to connect to PostgreSQL database at ${url}", e)
      }
    }

  public static function fetchSystemParameter(paramKey : String) : double {
    return fetchSystemParameter(paramKey, new Date())
  }

  public static function fetchSystemParameter(paramKey : String, ratingDate : Date) : double {
    return SystemParameterHandler.getParameter(paramKey, ratingDate)
  }

  public static function fetchBaseLossCost(territoryCode : String, coverageType : String) : double {
    return fetchBaseLossCost(territoryCode, coverageType, new Date())
  }

  public static function fetchBaseLossCost(territoryCode : String, coverageType : String, ratingDate : Date) : double {
    return TerritoryBaseRateHandler.getBaseLossCost(territoryCode, coverageType, ratingDate)
  }

  public static function fetchAgeFactor(age : int) : double {
    return fetchAgeFactor(age, new Date())
  }

  public static function fetchAgeFactor(age : int, ratingDate : Date) : double {
    return AgeFactorHandler.getAgeFactor(age, ratingDate)
  }

  public static function fetchViolationSurcharge(violationType : String) : double {
    return fetchViolationSurcharge(violationType, new Date())
  }

  public static function fetchViolationSurcharge(violationType : String, ratingDate : Date) : double {
    return ViolationFactorHandler.getViolationSurcharge(violationType, ratingDate)
  }

  public static function fetchVehicleSymbolFactor(symbol : int) : double {
    return fetchVehicleSymbolFactor(symbol, new Date())
  }

  public static function fetchVehicleSymbolFactor(symbol : int, ratingDate : Date) : double {
    return VehicleSymbolFactorHandler.getVehicleSymbolFactor(symbol, ratingDate)
  }

  public static function persistQuote(profile : PolicyRiskProfile, finalPremium : BigDecimal) {
    QuoteAuditHandler.persistQuote(profile, finalPremium)
  }

  public static function cleanupQuoteAuditLog(
      testRunStart : Timestamp,
      testRunEnd : Timestamp,
      testPremiums : BigDecimal[]
  ) {
    QuoteAuditHandler.cleanupQuoteAuditLog(testRunStart, testRunEnd, testPremiums)
  }

  public static function closeQuietly(rs : ResultSet, stmt : PreparedStatement, conn : Connection) {
    if (rs != null) {
      try { rs.close() } catch (e : Exception) {}
    }
    if (stmt != null) {
      try { stmt.close() } catch (e : Exception) {}
    }
    if (conn != null) {
      try { conn.close() } catch (e : Exception) {}
    }
  }
}