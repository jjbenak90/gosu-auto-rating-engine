package rateengine.db.hibernate

uses org.hibernate.Session
uses org.hibernate.SessionFactory
uses org.hibernate.boot.registry.StandardServiceRegistryBuilder
uses org.hibernate.cfg.Configuration
uses java.util.concurrent.locks.ReentrantLock

class HibernateSessionManager {

  private static final var DEFAULT_DB_URL : String = "jdbc:postgresql://localhost:5432/auto_rating_db"
  private static final var DEFAULT_DB_USER : String = "postgres"

  private static final var PROP_DB_URL : String = "rating.db.url"
  private static final var PROP_DB_USER : String = "rating.db.user"
  private static final var PROP_DB_PASSWORD : String = "rating.db.password"

  private static final var ENV_DB_URL : String = "RATING_DB_URL"
  private static final var ENV_DB_USER : String = "RATING_DB_USER"
  private static final var ENV_DB_PASSWORD : String = "RATING_DB_PASSWORD"

  private static final var FACTORY_LOCK : ReentrantLock = new ReentrantLock()
  private static var _sessionFactory : SessionFactory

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

  public static function getSessionFactory() : SessionFactory {
    if (_sessionFactory == null) {
      FACTORY_LOCK.lock()
      try {
        if (_sessionFactory == null) {
          var dbUrl = resolveConfig(PROP_DB_URL, ENV_DB_URL, DEFAULT_DB_URL)
          var dbUser = resolveConfig(PROP_DB_USER, ENV_DB_USER, DEFAULT_DB_USER)
          var dbPass = resolveConfig(PROP_DB_PASSWORD, ENV_DB_PASSWORD, null)

          if (dbPass == null or dbPass.trim().length == 0) {
            throw new RuntimeException("Missing required database password: set ${ENV_DB_PASSWORD} or ${PROP_DB_PASSWORD}")
          }

          var cfg = new Configuration().configure("hibernate.cfg.xml")
          cfg.setProperty("hibernate.connection.url", dbUrl)
          cfg.setProperty("hibernate.connection.username", dbUser)
          cfg.setProperty("hibernate.connection.password", dbPass)
          cfg.addAnnotatedClass(QuoteAuditLogEntity)
          cfg.addAnnotatedClass(SystemParameterEntity)
          cfg.addAnnotatedClass(TerritoryBaseRateEntity)
          cfg.addAnnotatedClass(AgeFactorEntity)

          var registry = new StandardServiceRegistryBuilder()
              .applySettings(cfg.getProperties())
              .build()
          _sessionFactory = cfg.buildSessionFactory(registry)
        }
      } finally {
        FACTORY_LOCK.unlock()
      }
    }
    return _sessionFactory
  }

  public static function openSession() : Session {
    return getSessionFactory().openSession()
  }

  public static function shutdown() {
    FACTORY_LOCK.lock()
    try {
      if (_sessionFactory != null and not _sessionFactory.Closed) {
        _sessionFactory.close()
        _sessionFactory = null
      }
    } finally {
      FACTORY_LOCK.unlock()
    }
  }
}