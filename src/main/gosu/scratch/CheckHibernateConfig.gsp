var tcclUrl = Thread.currentThread().getContextClassLoader().getResource("hibernate.cfg.xml")
var clsUrl  = Class.forName("scratch.CheckHibernateConfig").getClassLoader().getResource("hibernate.cfg.xml")

print("TCCL URL : " + tcclUrl)
print("Class URL: " + clsUrl)

if (tcclUrl == null and clsUrl == null) {
  throw new RuntimeException("hibernate.cfg.xml was not found on the classpath")
}