package rateengine.db.hibernate

uses javax.persistence.Column
uses javax.persistence.Entity
uses javax.persistence.GeneratedValue
uses javax.persistence.GenerationType
uses javax.persistence.Id
uses javax.persistence.Table
uses java.math.BigDecimal
uses java.sql.Timestamp

@Entity
@Table(:name = "quote_audit_log")
class QuoteAuditLogEntity {

  @Id
  @GeneratedValue(:strategy = GenerationType.IDENTITY)
  var _id : Long as Id

  @Column(:name = "territory_code", :nullable = false, :length = 20)
  var _territoryCode : String as TerritoryCode

  @Column(:name = "driver_age", :nullable = false)
  var _driverAge : int as DriverAge

  @Column(:name = "vehicle_symbol", :nullable = false)
  var _vehicleSymbol : int as VehicleSymbol

  @Column(:name = "major_violations", :nullable = false)
  var _majorViolations : int as MajorViolations

  @Column(:name = "minor_violations", :nullable = false)
  var _minorViolations : int as MinorViolations

  @Column(:name = "underwriting_tier", :nullable = false, :length = 40)
  var _underwritingTier : String as UnderwritingTier

  @Column(:name = "final_premium", :nullable = false, :precision = 12, :scale = 2)
  var _finalPremium : BigDecimal as FinalPremium

  @Column(:name = "created_at", :nullable = false)
  var _createdAt : Timestamp as CreatedAt

  construct() {}
}