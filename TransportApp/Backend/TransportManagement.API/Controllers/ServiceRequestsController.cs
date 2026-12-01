using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TransportManagement.API.Data;
using TransportManagement.API.Models;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace TransportManagement.API.Controllers
{
    [Route("api/[controller]")]
    [Microsoft.AspNetCore.Authorization.Authorize]
    [ApiController]
    public class ServiceRequestsController : ControllerBase
    {
        private readonly AppDbContext _context;

        public ServiceRequestsController(AppDbContext context)
        {
            _context = context;
        }

        // GET: api/ServiceRequests
        [HttpGet]
        public async Task<ActionResult<IEnumerable<ServiceRequest>>> GetServiceRequests()
        {
            return await _context.ServiceRequests
                .AsNoTracking()
                .AsSplitQuery()
                .Include(s => s.Vehicle)
                    .ThenInclude(v => v.FleetOwner)
                .Include(s => s.Trailer)
                    .ThenInclude(t => t.FleetOwner)
                .Include(s => s.Driver)
                .Include(s => s.Mechanic)
                .Include(s => s.Activities)
                .Include(s => s.Logs)
                .Include(s => s.Requisitions)
                .Include(s => s.Execution)
                    .ThenInclude(e => e!.UsedSpareParts)
                        .ThenInclude(usp => usp.SparePart)
                            .ThenInclude(sp => sp!.UnitOfMeasure)
                .Include(s => s.Execution)
                    .ThenInclude(e => e!.UsedSpareParts)
                        .ThenInclude(usp => usp.UnitOfMeasure)
                .OrderByDescending(s => s.DateRequested)
                .ToListAsync();
        }

        // GET: api/ServiceRequests/5
        [HttpGet("{id}")]
        public async Task<ActionResult<ServiceRequest>> GetServiceRequest(int id)
        {
            var serviceRequest = await _context.ServiceRequests
                .Include(s => s.Vehicle)
                    .ThenInclude(v => v.FleetOwner)
                .Include(s => s.Trailer)
                    .ThenInclude(t => t.FleetOwner)
                .Include(s => s.Driver)
                .Include(s => s.Mechanic)
                .Include(s => s.Activities)
                .Include(s => s.Logs.OrderByDescending(l => l.CreatedAt))
                .Include(s => s.Requisitions.OrderByDescending(r => r.DateRequested))
                .Include(s => s.Execution)
                    .ThenInclude(e => e.UsedSpareParts)
                        .ThenInclude(usp => usp.SparePart)
                            .ThenInclude(sp => sp!.UnitOfMeasure)
                .Include(s => s.Execution)
                    .ThenInclude(e => e.UsedSpareParts)
                        .ThenInclude(usp => usp.UnitOfMeasure)
                .Include(s => s.Execution)
                    .ThenInclude(e => e.UsedSpareParts)
                        .ThenInclude(usp => usp.PurchaseInvoiceDetail)
                            .ThenInclude(pid => pid!.PurchaseInvoice)
                                .ThenInclude(pi => pi!.Supplier)
                .AsSplitQuery()
                .FirstOrDefaultAsync(s => s.Id == id);

            if (serviceRequest == null)
            {
                return NotFound();
            }

            return serviceRequest;
        }

        // POST: api/ServiceRequests
        [HttpPost]
        public async Task<ActionResult<ServiceRequest>> PostServiceRequest(ServiceRequest serviceRequest)
        {
            serviceRequest.DateRequested = DateTime.UtcNow;
            serviceRequest.Status = "Pendiente";
            
            _context.ServiceRequests.Add(serviceRequest);
            await _context.SaveChangesAsync();

            return CreatedAtAction("GetServiceRequest", new { id = serviceRequest.Id }, serviceRequest);
        }

        public class AssignMechanicDto
        {
            public int MechanicId { get; set; }
        }

        // PUT: api/ServiceRequests/5/AssignMechanic
        [HttpPut("{id}/AssignMechanic")]
        public async Task<IActionResult> AssignMechanic(int id, [FromBody] AssignMechanicDto dto)
        {
            var request = await _context.ServiceRequests.FindAsync(id);
            if (request == null) return NotFound();

            request.MechanicId = dto.MechanicId;
            request.Status = "En Revisión";

            await _context.SaveChangesAsync();
            return NoContent();
        }

        // POST: api/ServiceRequests/5/Logs
        [HttpPost("{id}/Logs")]
        public async Task<ActionResult<ServiceLog>> AddLog(int id, [FromBody] ServiceLog log)
        {
            var request = await _context.ServiceRequests.FindAsync(id);
            if (request == null) return NotFound();

            log.ServiceRequestId = id;
            log.CreatedAt = DateTime.UtcNow;
            
            _context.ServiceLogs.Add(log);
            await _context.SaveChangesAsync();

            return Ok(log);
        }

        public class UpdateLogDto
        {
            public string Note { get; set; } = string.Empty;
        }

        // PUT: api/ServiceRequests/5/Logs/12
        [HttpPut("{id}/Logs/{logId}")]
        public async Task<ActionResult<ServiceLog>> UpdateLog(int id, int logId, [FromBody] UpdateLogDto dto)
        {
            if (string.IsNullOrWhiteSpace(dto.Note))
                return BadRequest(new { message = "La anotación no puede estar vacía." });

            var request = await _context.ServiceRequests.FindAsync(id);
            if (request == null) return NotFound();

            if (request.Status == "Completado" || request.Status == "Cerrado")
                return BadRequest(new { message = "No se puede editar la bitácora de un servicio completado o cerrado. Reabra el servicio primero." });

            var log = await _context.ServiceLogs
                .FirstOrDefaultAsync(l => l.Id == logId && l.ServiceRequestId == id);
            if (log == null) return NotFound(new { message = "Anotación no encontrada." });

            log.Note = dto.Note.Trim();
            await _context.SaveChangesAsync();

            return Ok(log);
        }

        // DELETE: api/ServiceRequests/5/Logs/12
        [HttpDelete("{id}/Logs/{logId}")]
        public async Task<IActionResult> DeleteLog(int id, int logId)
        {
            var request = await _context.ServiceRequests.FindAsync(id);
            if (request == null) return NotFound();

            if (request.Status == "Completado" || request.Status == "Cerrado")
                return BadRequest(new { message = "No se puede eliminar una anotación de un servicio completado o cerrado. Reabra el servicio primero." });

            var log = await _context.ServiceLogs
                .FirstOrDefaultAsync(l => l.Id == logId && l.ServiceRequestId == id);
            if (log == null) return NotFound(new { message = "Anotación no encontrada." });

            _context.ServiceLogs.Remove(log);
            await _context.SaveChangesAsync();

            return NoContent();
        }

        // POST: api/ServiceRequests/5/Requisitions
        [HttpPost("{id}/Requisitions")]
        public async Task<ActionResult<PurchaseRequisition>> AddRequisition(int id, [FromBody] PurchaseRequisition req)
        {
            var request = await _context.ServiceRequests.FindAsync(id);
            if (request == null) return NotFound();

            req.ServiceRequestId = id;
            req.DateRequested = DateTime.UtcNow;
            req.Status = "Pendiente";
            
            _context.PurchaseRequisitions.Add(req);
            await _context.SaveChangesAsync();

            return Ok(req);
        }

                public class UpdateActivitiesDto
        {
            public List<string> Activities { get; set; } = new List<string>();
        }

        // PUT: api/ServiceRequests/5/Activities
        [HttpPut("{id}/Activities")]
        public async Task<IActionResult> UpdateActivities(int id, [FromBody] UpdateActivitiesDto dto)
        {
            var request = await _context.ServiceRequests
                .Include(r => r.Activities)
                .FirstOrDefaultAsync(r => r.Id == id);
                
            if (request == null) return NotFound();

            var currentStatus = request.Status?.Trim() ?? "";
            bool isEditable = currentStatus.Contains("Pendiente", StringComparison.OrdinalIgnoreCase) 
                           || currentStatus.Contains("Revisi", StringComparison.OrdinalIgnoreCase);

            if (!isEditable)
            {
                return BadRequest("Solo se pueden modificar las actividades si el servicio está pendiente o en revisión.");
            }

            // Remove existing
            if (request.Activities != null && request.Activities.Any())
            {
                _context.ServiceRequestActivities.RemoveRange(request.Activities);
            }
            
            // Add new
            if (dto.Activities != null)
            {
                foreach (var act in dto.Activities)
                {
                    if (!string.IsNullOrWhiteSpace(act))
                    {
                        _context.ServiceRequestActivities.Add(new ServiceRequestActivity 
                        { 
                            ServiceRequestId = request.Id,
                            CompanyId = request.CompanyId,
                            Description = act.Trim() 
                        });
                    }
                }
            }

            await _context.SaveChangesAsync();
            return NoContent();
        }

        public class AddUsedPartDto
        {
            public int SparePartId { get; set; }
            public decimal Quantity { get; set; }
            public int? UnitOfMeasureId { get; set; }
        }

        // POST: api/ServiceRequests/5/UsedParts
        [HttpPost("{id}/UsedParts")]
        public async Task<ActionResult<ServiceExecutionSparePart>> AddUsedPart(int id, [FromBody] AddUsedPartDto dto)
        {
            if (dto.Quantity <= 0)
                return BadRequest(new { message = "La cantidad a descontar debe ser mayor a cero." });

            var request = await _context.ServiceRequests
                .Include(r => r.Execution)
                .FirstOrDefaultAsync(r => r.Id == id);
                
            if (request == null) return NotFound();

            var part = await _context.SpareParts
                .Include(sp => sp.UnitOfMeasure)
                .Include(sp => sp.SparePartUnits)
                .FirstOrDefaultAsync(sp => sp.Id == dto.SparePartId);
            if (part == null) return NotFound(new { message = "Repuesto no encontrado." });

            int? effectiveUnitId = (dto.UnitOfMeasureId.HasValue && dto.UnitOfMeasureId.Value > 0)
                ? dto.UnitOfMeasureId.Value
                : part.UnitOfMeasureId;

            decimal baseQuantity = await _context.GetBaseQuantityAsync(dto.SparePartId, effectiveUnitId, dto.Quantity);

            if (part.ItemType != "Servicio" && part.StockQuantity < baseQuantity)
            {
                string baseUnitAbbr = part.UnitOfMeasure?.Abbreviation ?? "UND";
                return BadRequest(new { message = $"Stock insuficiente. Disponible: {part.StockQuantity:0.####} {baseUnitAbbr}, requerido: {baseQuantity:0.####} {baseUnitAbbr}." });
            }

            // Ensure execution exists
            if (request.Execution == null)
            {
                request.Execution = new ServiceExecution { ServiceRequestId = id };
                _context.ServiceExecutions.Add(request.Execution);
                await _context.SaveChangesAsync();
            }

            decimal multiplier = dto.Quantity == 0 ? 1m : (baseQuantity / dto.Quantity);
            decimal effectiveUnitCost = Math.Round(part.UnitCost * multiplier, 2);

            var usedPart = new ServiceExecutionSparePart
            {
                CompanyId = request.CompanyId,
                ServiceExecutionId = request.Execution.Id,
                SparePartId = dto.SparePartId,
                Quantity = dto.Quantity,
                UnitCost = effectiveUnitCost,
                UnitOfMeasureId = effectiveUnitId,
                ItemType = part.ItemType == "Servicio" ? "S" : "C",
                Description = part.Name
            };

            // Deduct converted base quantity from stock
            if (part.ItemType != "Servicio")
            {
                part.StockQuantity -= baseQuantity;
            }

            _context.ServiceExecutionSpareParts.Add(usedPart);
            await _context.SaveChangesAsync();

            return Ok(usedPart);
        }

        // DELETE: api/ServiceRequests/5/UsedParts/12
        [HttpDelete("{id}/UsedParts/{usedPartId}")]
        public async Task<IActionResult> RemoveUsedPart(int id, int usedPartId)
        {
            var request = await _context.ServiceRequests
                .Include(r => r.Execution)
                .FirstOrDefaultAsync(r => r.Id == id);

            if (request == null || request.Execution == null) return NotFound();

            var usedPart = await _context.ServiceExecutionSpareParts
                .FirstOrDefaultAsync(p => p.Id == usedPartId && p.ServiceExecutionId == request.Execution.Id);

            if (usedPart == null) return NotFound("Registro no encontrado.");

            // Restore physical stock (converted to base unit) if it was not a service and not from a cancelled invoice
            if (usedPart.ItemType != "S" && usedPart.SparePartId.HasValue && usedPart.SparePartId.Value > 0)
            {
                var part = await _context.SpareParts.FindAsync(usedPart.SparePartId.Value);
                if (part != null && part.ItemType != "Servicio")
                {
                    bool isCancelledPurchase = false;
                    if (usedPart.PurchaseInvoiceDetailId.HasValue)
                    {
                        var invDetail = await _context.PurchaseInvoiceDetails
                            .Include(pid => pid.PurchaseInvoice)
                            .FirstOrDefaultAsync(pid => pid.Id == usedPart.PurchaseInvoiceDetailId.Value);
                        if (invDetail?.PurchaseInvoice?.IsCancelled == true)
                        {
                            isCancelledPurchase = true;
                        }
                    }
                    if (!isCancelledPurchase)
                    {
                        decimal baseRestoreQty = await _context.GetBaseQuantityAsync(usedPart.SparePartId.Value, usedPart.UnitOfMeasureId, usedPart.Quantity);
                        part.StockQuantity += baseRestoreQty;
                    }
                }
            }

            _context.ServiceExecutionSpareParts.Remove(usedPart);
            await _context.SaveChangesAsync();

            return NoContent();
        }

        // POST: api/ServiceRequests/5/Execute
        [HttpPost("{id}/Execute")]
        public async Task<IActionResult> ExecuteService(int id, [FromBody] ServiceExecution execution)
        {
            var request = await _context.ServiceRequests
                .Include(r => r.Execution)
                .Include(r => r.Vehicle)
                .Include(r => r.Trailer)
                .Include(r => r.Mechanic)
                .FirstOrDefaultAsync(r => r.Id == id);
                
            if (request == null) return NotFound();

            if (request.Execution == null)
            {
                execution.ServiceRequestId = id;
                execution.DateCompleted = DateTime.UtcNow;
                _context.ServiceExecutions.Add(execution);
            }
            else
            {
                request.Execution.FinalObservations = execution.FinalObservations;
                request.Execution.DiagnosisObservations = execution.DiagnosisObservations;
                request.Execution.MileageAtService = execution.MileageAtService;
                request.Execution.DateCompleted = DateTime.UtcNow;
            }
            
            request.Status = "Completado";

            // Update mileage
            var mileage = execution.MileageAtService ?? (request.Execution?.MileageAtService);
            if (mileage.HasValue)
            {
                if (request.VehicleId.HasValue && request.Vehicle != null)
                {
                    request.Vehicle.CurrentMileage = mileage.Value;
                    request.Vehicle.LastMaintenanceMileage = mileage.Value;
                }
                else if (request.TrailerId.HasValue && request.Trailer != null)
                {
                    request.Trailer.CurrentMileage = mileage.Value;
                    request.Trailer.LastMaintenanceMileage = mileage.Value;
                }
            }

            // --- AUTO-CREATE MAINTENANCE ORDER ---
            var maintenanceOrder = new MaintenanceOrder
            {
                CompanyId = request.CompanyId,
                VehicleId = request.VehicleId,
                TrailerId = request.TrailerId,
                ServiceRequestId = request.Id,
                Date = DateTime.UtcNow,
                Type = request.RepairType,
                MileageAtMaintenance = mileage ?? 0,
                MechanicAssigned = request.Mechanic?.Name ?? "Varios",
                Notes = $"Servicio completado desde Ticket #{request.Id}. " + (execution.FinalObservations ?? "")
            };
            _context.MaintenanceOrders.Add(maintenanceOrder);
            // -------------------------------------

            await _context.SaveChangesAsync();
            return NoContent();
        }

        // POST: api/ServiceRequests/5/reopen
        [HttpPost("{id}/reopen")]
        public async Task<IActionResult> ReopenService(int id)
        {
            var request = await _context.ServiceRequests
                .Include(r => r.Execution)
                .Include(r => r.Logs)
                .FirstOrDefaultAsync(r => r.Id == id);

            if (request == null)
                return NotFound(new { message = $"Solicitud de servicio #{id} no encontrada." });

            if (request.Status != "Completado" && request.Status != "Cerrado")
            {
                return BadRequest(new { message = "Solo se pueden reabrir solicitudes que estén en estatus Completado o Cerrado." });
            }

            request.Status = "En Revisión";

            if (request.Execution != null)
            {
                request.Execution.DateCompleted = null;
            }

            // Eliminar la orden de mantenimiento generada automáticamente para este servicio para evitar duplicados
            var maintenanceOrders = await _context.MaintenanceOrders
                .Where(m => m.ServiceRequestId == request.Id)
                .ToListAsync();
            if (maintenanceOrders.Any())
            {
                _context.MaintenanceOrders.RemoveRange(maintenanceOrders);
            }

            // Registrar en la bitácora del servicio
            _context.ServiceLogs.Add(new ServiceLog
            {
                CompanyId = request.CompanyId,
                ServiceRequestId = request.Id,
                CreatedAt = DateTime.UtcNow,
                Note = "Servicio reabierto por el usuario. Estatus actualizado a 'En Revisión'.",
                CreatedBy = "Sistema / Usuario"
            });

            await _context.SaveChangesAsync();
            return Ok(new { message = "Servicio reabierto exitosamente.", status = request.Status });
        }
    
        // DELETE: api/ServiceRequests/5
                // DELETE: api/ServiceRequests/5
        [HttpDelete("{id}")]
        [HttpPost("{id}/delete")]
        [HttpPost("delete/{id}")]
        public async Task<IActionResult> DeleteServiceRequest(int id)
        {
            try
            {
                var request = await _context.ServiceRequests
                    .IgnoreQueryFilters()
                    .Include(s => s.Activities)
                    .Include(s => s.Logs)
                    .Include(s => s.Requisitions)
                    .Include(s => s.Execution)
                    .FirstOrDefaultAsync(s => s.Id == id);

                if (request == null) 
                    return NotFound(new { message = $"Solicitud #{id} no encontrada en la base de datos." });

                if (request.Execution != null || request.Status == "Completado" || request.Status == "Cerrado")
                {
                    return BadRequest(new { message = "No se puede eliminar una solicitud que ya tiene ejecución de servicio registrada o está completada." });
                }

                if (request.Requisitions != null && request.Requisitions.Any())
                {
                    return BadRequest(new { message = "No se puede eliminar la solicitud porque tiene requisiciones de repuestos vinculadas." });
                }

                if (request.Activities != null && request.Activities.Any())
                {
                    _context.ServiceRequestActivities.RemoveRange(request.Activities);
                }

                if (request.Logs != null && request.Logs.Any())
                {
                    _context.ServiceLogs.RemoveRange(request.Logs);
                }

                _context.ServiceRequests.Remove(request);
                await _context.SaveChangesAsync();

                return Ok(new { message = $"Solicitud #{id} eliminada exitosamente." });
            }
            catch (DbUpdateException dbEx)
            {
                return BadRequest(new { message = $"No se pudo eliminar la solicitud #{id} debido a dependencias en la base de datos: {dbEx.InnerException?.Message ?? dbEx.Message}" });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = $"Error al procesar la eliminación: {ex.Message}" });
            }
        }
}
}

