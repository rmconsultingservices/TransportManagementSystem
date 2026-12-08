using System.ComponentModel.DataAnnotations.Schema;
using System;
using System.ComponentModel.DataAnnotations;

using System.Text.Json.Serialization;

namespace TransportManagement.API.Models
{
    public class PurchaseRequisition : IMustHaveCompany
    {
        public int CompanyId { get; set; }
        public Company? Company { get; set; }

        public int Id { get; set; }
        
        public int? ServiceRequestId { get; set; }
        
        [JsonIgnore]
        public ServiceRequest? ServiceRequest { get; set; }

        public int? MechanicId { get; set; }
        [ForeignKey("MechanicId")]
        public Mechanic? Mechanic { get; set; }

        public int? SparePartId { get; set; }
        [ForeignKey("SparePartId")]
        public SparePart? SparePart { get; set; }

        public DateTime DateRequested { get; set; } = DateTime.UtcNow;
        
        [Required]
        public string PartNameOrDescription { get; set; } = string.Empty;
        
        [Column(TypeName = "decimal(18,4)")]
        public decimal Quantity { get; set; } = 1;

        public string? Observations { get; set; }

        // Pendiente, Cotizando, Aprobada, Rechazada, Comprada
        public string Status { get; set; } = "Pendiente";

        public ICollection<Quotation> Quotations { get; set; } = new List<Quotation>();
        public int? UnitOfMeasureId { get; set; }
        public UnitOfMeasure? UnitOfMeasure { get; set; }
    }
}
