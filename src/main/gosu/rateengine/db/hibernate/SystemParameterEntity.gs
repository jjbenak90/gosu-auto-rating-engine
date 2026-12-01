package rateengine.db.hibernate

uses javax.persistence.Column
uses javax.persistence.Entity
uses javax.persistence.GeneratedValue
uses javax.persistence.GenerationType
uses javax.persistence.Id
uses javax.persistence.Table
uses java.math.BigDecimal
uses java.sql.Date

@Entity
@Table(:name = "system_parameters")
class SystemParameterEntity {

  @Id
  @GeneratedValue(:strategy = GenerationType.IDENTITY)
  var _id : Long as Id

  @Column(:name = "param_key", :nullable = false)
  var _paramKey : String as ParamKey

  @Column(:name = "param_value", :nullable = false, :precision = 18, :scale = 6)
  var _paramValue : BigDecimal as ParamValue

  @Column(:name = "effective_date", :nullable = false)
  var _effectiveDate : Date as EffectiveDate

  @Column(:name = "expiration_date")
  var _expirationDate : Date as ExpirationDate

  construct() {}
}