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
@Table(:name = "territory_base_rates")
class TerritoryBaseRateEntity {

  @Id
  @GeneratedValue(:strategy = GenerationType.IDENTITY)
  var _id : Long as Id

  @Column(:name = "territory_code", :nullable = false)
  var _territoryCode : String as TerritoryCode

  @Column(:name = "coverage_type", :nullable = false)
  var _coverageType : String as CoverageType

  @Column(:name = "base_loss_cost", :nullable = false, :precision = 18, :scale = 6)
  var _baseLossCost : BigDecimal as BaseLossCost

  @Column(:name = "effective_date", :nullable = false)
  var _effectiveDate : Date as EffectiveDate

  @Column(:name = "expiration_date")
  var _expirationDate : Date as ExpirationDate

  construct() {}
}