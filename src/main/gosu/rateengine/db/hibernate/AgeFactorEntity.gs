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
@Table(:name = "age_factors")
class AgeFactorEntity {

  @Id
  @GeneratedValue(:strategy = GenerationType.IDENTITY)
  var _id : Long as Id

  @Column(:name = "min_age", :nullable = false)
  var _minAge : int as MinAge

  @Column(:name = "max_age", :nullable = false)
  var _maxAge : int as MaxAge

  @Column(:name = "factor", :nullable = false, :precision = 18, :scale = 6)
  var _factor : BigDecimal as Factor

  @Column(:name = "effective_date", :nullable = false)
  var _effectiveDate : Date as EffectiveDate

  @Column(:name = "expiration_date")
  var _expirationDate : Date as ExpirationDate

  construct() {}
}