// src/components/AppointmentsList.jsx
import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { getAppointmentsWithFilterService, deleteAppointmentService, updateAppointmentService, updateAppointmentStatusService } from "@services/appointmentsService";
import { motion, AnimatePresence } from "framer-motion";
import { Calendar, Clock, User, FileText, CheckCircle, Filter, X, Search, Pencil, Check } from "lucide-react";

const STATUS_CONFIG = {
  pendiente:  { label: "Pendiente",  color: "#a855f7", bg: "bg-purple-500", ring: "ring-purple-500" },
  en_proceso: { label: "En proceso", color: "#3b82f6", bg: "bg-blue-500",   ring: "ring-blue-500"   },
  terminado:  { label: "Terminado",  color: "#22c55e", bg: "bg-green-500",  ring: "ring-green-500"  },
};

export const AppointmentsList = () => {
  // ============================================
  // ESTADO
  // ============================================
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("today");
  const [confirmationMessage, setConfirmationMessage] = useState("");
  const [selectedAppointment, setSelectedAppointment] = useState(null);
  const [statuses, setStatuses] = useState(() => {
    try {
      const saved = localStorage.getItem('appointmentStatuses');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });
  const [openPicker, setOpenPicker] = useState(null);
  const [search, setSearch] = useState("");
  const [allAppointments, setAllAppointments] = useState(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({ customerName: "", description: "" });
  const [editLoading, setEditLoading] = useState(false);
  const pickerRef = useRef(null);

  // Cerrar picker al hacer click fuera o al hacer scroll
  useEffect(() => {
    const handleClick = (e) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target)) {
        setOpenPicker(null);
      }
    };
    const handleScroll = () => setOpenPicker(null);
    document.addEventListener("mousedown", handleClick);
    window.addEventListener("scroll", handleScroll, true);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      window.removeEventListener("scroll", handleScroll, true);
    };
  }, []);

  const setStatus = async (id, status) => {
    setStatuses(prev => {
      const updated = { ...prev, [id]: status };
      try { localStorage.setItem('appointmentStatuses', JSON.stringify(updated)); } catch {}
      return updated;
    });
    setOpenPicker(null);
    try {
      await updateAppointmentStatusService(id, status);
    } catch (err) {
      console.error('[setStatus] error al guardar estado:', err);
    }
  };

  // ============================================
  // EFECTOS
  // ============================================
  useEffect(() => {
    fetchAppointments();
  }, [filter]);

  // Cargar todas las citas cuando el usuario escribe en el buscador
  useEffect(() => {
    const query = search.trim();
    if (!query) {
      setAllAppointments(null);
      return;
    }
    if (filter === "all") return; // ya tenemos todas
    if (allAppointments !== null) return; // ya cargadas

    setSearchLoading(true);
    getAppointmentsWithFilterService("all")
      .then((data) => {
        const valid = Array.isArray(data) ? data.filter((a) => a?.date) : [];
        setAllAppointments(valid);
        setStatuses((prev) => {
          const merged = { ...prev };
          valid.forEach((appt) => {
            const id = appt._id || appt.id;
            if (appt.status) merged[id] = appt.status;
          });
          return merged;
        });
      })
      .catch(() => {})
      .finally(() => setSearchLoading(false));
  }, [search, filter, allAppointments]);

  // ============================================
  // FUNCIONES DE DATOS
  // ============================================
  const fetchAppointments = async () => {
    setLoading(true);
    setError("");

    try {
      const data = await getAppointmentsWithFilterService(filter);
      const validAppointments = Array.isArray(data) ? data.filter(appt => appt?.date) : [];
      setAppointments(validAppointments);
      // Si el backend ya devuelve status, tiene prioridad sobre localStorage
      setStatuses(prev => {
        const merged = { ...prev };
        validAppointments.forEach(appt => {
          const id = appt._id || appt.id;
          if (appt.status) merged[id] = appt.status;
        });
        try { localStorage.setItem('appointmentStatuses', JSON.stringify(merged)); } catch {}
        return merged;
      });
    } catch {
      setError("No se pudieron cargar las citas.");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    const ok = window.confirm("¿Estás seguro que deseas completar esta cita?");
    if (!ok) return;

    const idStr = String(id);
    
    // Eliminación optimista
    setAppointments(prev => prev.filter(a => String(a._id || a.id || '') !== idStr));
    setAllAppointments(prev => prev ? prev.filter(a => String(a._id || a.id || '') !== idStr) : null);
    setConfirmationMessage("✅ Cita completada correctamente.");
    setTimeout(() => setConfirmationMessage(""), 3000);

    try {
      await deleteAppointmentService(id);
    } catch {
      await fetchAppointments();
      setConfirmationMessage("❌ No se pudo completar la cita.");
      setTimeout(() => setConfirmationMessage(""), 3000);
    }
  };

  const openModal = (appt) => {
    setSelectedAppointment(appt);
    setIsEditing(false);
    setEditForm({ customerName: appt.customerName || "", description: appt.description || "" });
  };

  const closeModal = () => {
    setSelectedAppointment(null);
    setIsEditing(false);
  };

  const handleSaveEdit = async () => {
    const id = selectedAppointment._id || selectedAppointment.id;
    setEditLoading(true);
    try {
      await updateAppointmentService(id, {
        customerName: editForm.customerName,
        description: editForm.description,
      });
      const updated = { ...selectedAppointment, ...editForm };
      setSelectedAppointment(updated);
      setAppointments(prev =>
        prev.map(a => (String(a._id || a.id) === String(id) ? { ...a, ...editForm } : a))
      );
      setAllAppointments(prev =>
        prev ? prev.map(a => (String(a._id || a.id) === String(id) ? { ...a, ...editForm } : a)) : null
      );
      setIsEditing(false);
      setConfirmationMessage("✅ Cita actualizada correctamente.");
      setTimeout(() => setConfirmationMessage(""), 3000);
    } catch (err) {
      console.error('[handleSaveEdit] error:', err);
      setConfirmationMessage("❌ No se pudo actualizar la cita.");
      setTimeout(() => setConfirmationMessage(""), 3000);
    } finally {
      setEditLoading(false);
    }
  };

  // ============================================
  // FUNCIONES DE FORMATO
  // ============================================
  const formatFechaLarga = (fechaStr) => {
    if (!fechaStr) return "—";
    
    try {
      const [year, month, day] = fechaStr.split('-').map(Number);
      const fecha = new Date(year, month - 1, day);
      
      const opciones = {
        weekday: "long",
        day: "numeric",
        month: "long",
      };
      
      const texto = fecha.toLocaleDateString("es-ES", opciones);
      return texto.charAt(0).toUpperCase() + texto.slice(1);
    } catch {
      return fechaStr;
    }
  };

  const formatHora = (h) => {
    if (h === null || h === undefined || h === '') {
      return "Sin hora asignada";
    }

    let horaStr = String(h).trim();

    if (typeof h === 'number') {
      horaStr = `${Math.floor(h % 24)}:00`;
    }

    const regexAMPM = /^([0-9]{1,2}):([0-9]{2})\s*(AM|PM)$/i;
    if (regexAMPM.test(horaStr)) {
      const match = horaStr.match(regexAMPM);
      let hours = parseInt(match[1]);
      const minutes = parseInt(match[2]);
      const ampm = match[3].toUpperCase();

      if (ampm === "PM" && hours < 12) hours += 12;
      if (ampm === "AM" && hours === 12) hours = 0;

      const fecha = new Date();
      fecha.setHours(hours, minutes, 0, 0);
      
      return fecha.toLocaleTimeString("es-CO", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });
    }

    const regexHHMM = /^([01]?[0-9]|2[0-3]):[0-5][0-9]$/;
    if (regexHHMM.test(horaStr)) {
      const [hours, minutes] = horaStr.split(':').map(Number);
      
      if (isNaN(hours) || isNaN(minutes) || hours > 23 || minutes > 59) {
        return "Hora inválida";
      }

      const fecha = new Date();
      fecha.setHours(hours, minutes, 0, 0);
      
      return fecha.toLocaleTimeString("es-CO", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });
    }

    return horaStr;
  };

  // ============================================
  // FUNCIONES DE FILTRADO (MEMOIZADAS)
  // ============================================
  const filterAppointments = useCallback((appts) => {
    const today = new Date();
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

    switch (filter) {
      case "today":
        return appts.filter((appt) => appt?.date === todayStr);

      case "thisWeek": {
        const startOfWeek = new Date(today);
        startOfWeek.setDate(today.getDate() - today.getDay());
        startOfWeek.setHours(0, 0, 0, 0);
        const endOfWeek = new Date(startOfWeek);
        endOfWeek.setDate(startOfWeek.getDate() + 6);
        endOfWeek.setHours(23, 59, 59, 999);
        return appts.filter((appt) => {
          if (!appt?.date) return false;
          const d = new Date(appt.date + 'T00:00:00');
          return d >= startOfWeek && d <= endOfWeek;
        });
      }

      case "currentMonth":
        return appts.filter((appt) => {
          const apptDate = appt?.date;
          if (!apptDate) return false;

          const [year, month] = apptDate.split('-').map(Number);
          return year === today.getFullYear() && month === (today.getMonth() + 1);
        });

      case "all":
      default:
        return appts;
    }
  }, [filter]);

  const DIAS_ES  = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
  const MESES_ES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

  const getDateParts = (dateStr) => {
    if (!dateStr) return { dayName: "", monthName: "", year: "" };
    const [year, month, day] = dateStr.split("-").map(Number);
    const date = new Date(year, month - 1, day);
    return {
      dayName:   DIAS_ES[date.getDay()],
      monthName: MESES_ES[month - 1],
      year:      String(year),
    };
  };

  const filteredAndSortedAppointments = useMemo(() => {
    const query = search.trim().toLowerCase();
    // Si hay búsqueda activa, usar allAppointments (todas) si ya cargaron, si no el estado actual
    const base = query ? (allAppointments ?? appointments) : filterAppointments(appointments);
    return base
      .filter((appt) => {
        if (!query) return true;
        const name = (appt?.customerName || "").toLowerCase();
        const desc = (appt?.description || "").toLowerCase();
        const { dayName, monthName, year } = getDateParts(appt?.date);
        return (
          name.includes(query) ||
          desc.includes(query) ||
          (appt?.date || "").includes(query) ||
          dayName.includes(query) ||
          monthName.includes(query) ||
          year.includes(query)
        );
      })
      .sort((a, b) => {
      const dateA = a?.date || '';
      const dateB = b?.date || '';

      if (dateA !== dateB) {
        return dateA.localeCompare(dateB);
      }

      const hourA = a?.hour || '';
      const hourB = b?.hour || '';
      return hourA.localeCompare(hourB);
    });
  }, [appointments, allAppointments, filterAppointments, search]);

  // ============================================
  // ESTADOS DE CARGA Y ERROR
  // ============================================
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#0f172a] via-[#1e293b] to-[#0f172a]">
        <div className="text-center">
          <div className="relative w-20 h-20 mx-auto mb-6">
            <div className="absolute inset-0 rounded-full border-4 border-purple-500/20"></div>
            <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-purple-500 animate-spin"></div>
            <div className="absolute inset-2 rounded-full border-4 border-transparent border-t-pink-500 animate-spin" style={{ animationDuration: '1.5s' }}></div>
            <div className="absolute inset-0 flex items-center justify-center">
              <Calendar className="w-6 h-6 text-purple-400 animate-pulse" />
            </div>
          </div>
          <h2 className="text-lg sm:text-xl font-bold bg-gradient-to-r from-purple-400 via-pink-400 to-purple-400 bg-clip-text text-transparent mb-2">
            Cargando Citas
          </h2>
          <p className="text-white/60 text-sm">Obteniendo tus citas agendadas...</p>
          
          <div className="flex justify-center gap-2 mt-4">
            <div className="w-2 h-2 bg-purple-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
            <div className="w-2 h-2 bg-pink-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
            <div className="w-2 h-2 bg-purple-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#0f172a] via-[#1e293b] to-[#0f172a]">
        <div className="text-center px-4">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-red-500/10 border border-red-500/20 flex items-center justify-center">
            <span className="text-3xl">⚠️</span>
          </div>
          <p className="text-red-400 text-lg font-semibold mb-4">{error}</p>
          <button
            onClick={fetchAppointments}
            className="bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 px-6 py-2.5 rounded-xl transition-all text-white font-semibold shadow-lg hover:scale-105 text-sm"
          >
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  // ============================================
  // RENDER PRINCIPAL
  // ============================================
  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0f172a] to-[#0f172a] px-3 sm:px-6 lg:px-8 py-6 sm:py-10">
      <div className="max-w-7xl mx-auto">
        {/* Header y Filtro en la misma fila */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6 sm:mb-8">
          {/* Header */}
          <div className="flex items-center gap-2">
            <div className="w-1 h-8 sm:h-10 bg-gradient-to-b from-purple-500 to-pink-500 rounded-full"></div>
            <h1 className="text-xl sm:text-2xl md:text-3xl font-bold bg-gradient-to-r from-purple-400 via-pink-400 to-purple-400 bg-clip-text text-transparent">
              Citas Agendadas
            </h1>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Buscador */}
            <div className="relative flex items-center">
              {searchLoading
                ? <div className="absolute left-3 w-4 h-4 border-2 border-purple-400/40 border-t-purple-400 rounded-full animate-spin pointer-events-none" />
                : <Search className="absolute left-3 w-4 h-4 text-white/40 pointer-events-none" />
              }
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por nombre, día, mes o año..."
                className="bg-slate-800/60 backdrop-blur-sm border border-white/10 rounded-xl pl-9 pr-8 py-2 text-sm text-white placeholder-white/30 focus:outline-none focus:border-purple-500/50 w-64"
              />
              {search && (
                <button onClick={() => setSearch("")} className="absolute right-2 text-white/40 hover:text-white transition-colors">
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Filtro compacto */}
            <div className="flex items-center gap-2 bg-slate-800/60 backdrop-blur-sm rounded-xl px-3 py-2 border border-white/10">
              <Filter className="w-4 h-4 text-purple-400 flex-shrink-0" />
              <select
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                className="bg-transparent text-white text-sm font-medium focus:outline-none cursor-pointer pr-2"
              >
                <option value="today" className="bg-[#1e293b]">Hoy</option>
                <option value="thisWeek" className="bg-[#1e293b]">Esta semana</option>
                <option value="currentMonth" className="bg-[#1e293b]">Este mes</option>
                <option value="all" className="bg-[#1e293b]">Todas</option>
              </select>
            </div>
          </div>
        </div>

        {/* Mensaje de confirmación */}
        <AnimatePresence>
          {confirmationMessage && (
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="mb-4"
            >
              <div className={`inline-block px-4 py-2 rounded-xl font-semibold text-sm shadow-lg ${
                confirmationMessage.includes('❌') 
                  ? 'bg-red-500/20 text-red-300 border border-red-400/30' 
                  : 'bg-green-500/20 text-green-300 border border-green-400/30'
              }`}>
                {confirmationMessage}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Lista de citas */}
        {filteredAndSortedAppointments.length === 0 ? (
          <div className="text-center py-12 sm:py-16">
            <div className="inline-block bg-slate-800/60 backdrop-blur-sm rounded-2xl px-8 py-10 border border-white/10">
              <div className="text-4xl mb-4 opacity-30"></div>
              <p className="text-lg sm:text-xl text-white font-semibold mb-1">
                {search.trim()
                  ? `Sin resultados para "${search.trim()}"`
                  : filter === "today"
                  ? "No hay citas para hoy"
                  : filter === "thisWeek"
                  ? "No hay citas esta semana"
                  : filter === "currentMonth"
                  ? "No hay citas este mes"
                  : "No hay citas registradas"}
              </p>
              <p className="text-white/50 text-xs sm:text-sm">Las citas aparecerán aquí cuando se agenden</p>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <AnimatePresence>
              {filteredAndSortedAppointments.map((appt) => {
                const fecha = formatFechaLarga(appt?.date);
                const hora = formatHora(appt?.hour);
                const id = appt._id || appt.id;
                const description = appt?.description?.trim() || "Sin descripción";

                const currentStatus = statuses[id] || "pendiente";
                const statusCfg = STATUS_CONFIG[currentStatus];
                const isPickerOpen = openPicker === id;

                return (
                  <motion.div
                    key={id}
                    initial={{ opacity: 1, scale: 1 }}
                    exit={{
                      opacity: 0,
                      scale: 0.95,
                      x: -50,
                      transition: { duration: 0.3 }
                    }}
                    layout
                    style={{ zIndex: isPickerOpen ? 10 : 1 }}
                    className="relative bg-slate-800/60 backdrop-blur-sm rounded-xl shadow-lg border border-white/10 hover:border-purple-500/30 transition-all overflow-visible flex"
                  >
                    {/* Barra lateral de estado */}
                    <div className="relative flex-shrink-0">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenPicker(isPickerOpen ? null : id);
                        }}
                        style={{ backgroundColor: statusCfg.color }}
                        className="w-3 h-full rounded-l-xl cursor-pointer hover:opacity-80 transition-opacity"
                        title="Cambiar estado"
                      />
                      {/* Dropdown de estado */}
                      <AnimatePresence>
                        {isPickerOpen && (
                          <motion.div
                            ref={pickerRef}
                            initial={{ opacity: 0, scale: 0.95, x: -8 }}
                            animate={{ opacity: 1, scale: 1, x: 0 }}
                            exit={{ opacity: 0, scale: 0.95, x: -8 }}
                            transition={{ duration: 0.15 }}
                            className="absolute left-5 top-2 z-[9999] bg-slate-900 border border-white/15 rounded-xl shadow-2xl p-2 min-w-[150px]"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <p className="text-[10px] text-white/40 font-semibold px-2 pb-1 uppercase tracking-wide">
                              Cambiar estado
                            </p>
                            {Object.entries(STATUS_CONFIG).map(([key, cfg]) => (
                              <button
                                key={key}
                                onClick={() => setStatus(id, key)}
                                className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-sm text-white hover:bg-white/10 transition-colors ${currentStatus === key ? 'bg-white/10' : ''}`}
                              >
                                <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: cfg.color }} />
                                {cfg.label}
                                {currentStatus === key && <span className="ml-auto text-white/40 text-xs">✓</span>}
                              </button>
                            ))}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>

                    {/* Contenido de la tarjeta */}
                    <div className="flex-1 p-4 sm:p-5">
                    <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                      {/* Información de la cita */}
                      <div className="flex-1 grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                        {/* Fecha */}
                        <div className="flex items-start gap-2">
                          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-white/5 flex items-center justify-center flex-shrink-0">
                            <Calendar className="w-4 h-4 text-white/40" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-[10px] sm:text-xs text-white/50">Fecha</p>
                            <p className="text-xs sm:text-sm font-semibold text-white truncate">{fecha}</p>
                          </div>
                        </div>

                        {/* Hora */}
                        <div className="flex items-start gap-2">
                          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-white/5 flex items-center justify-center flex-shrink-0">
                            <Clock className="w-4 h-4 text-white/40" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-[10px] sm:text-xs text-white/50">Hora</p>
                            <p className="text-xs sm:text-sm font-semibold text-white">{hora}</p>
                          </div>
                        </div>

                        {/* Cliente */}
                        <div className="flex items-start gap-2">
                          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-white/5 flex items-center justify-center flex-shrink-0">
                            <User className="w-4 h-4 text-white/40" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-[10px] sm:text-xs text-white/50">Cliente</p>
                            <p className="text-xs sm:text-sm font-semibold text-white truncate">{appt?.customerName || "—"}</p>
                          </div>
                        </div>

                        {/* Descripción */}
                        <div className="flex items-start gap-2 overflow-hidden">
                          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-white/5 flex items-center justify-center flex-shrink-0">
                            <FileText className="w-4 h-4 text-white/40" />
                          </div>
                          <div className="min-w-0 flex-1 overflow-hidden">
                            <p className="text-[10px] sm:text-xs text-white/50">Descripción</p>
                            <p className="text-xs sm:text-sm text-white/80 leading-relaxed truncate" title={description}>
                              {description || "Sin descripción"}
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Botón de completar */}
                      <div className="flex justify-end lg:justify-center lg:pt-1">
                        <button
                          onClick={() => openModal(appt)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/20 hover:border-white/40 text-white hover:bg-white/5 transition-all text-xs sm:text-sm mr-2"
                          title="Ver detalles"
                        >
                          <FileText className="w-4 h-4 text-white" />
                          <span className="font-medium">Ver</span>
                        </button>
                        <button
                          onClick={() => handleDelete(id)}
                          className="bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-700 hover:to-emerald-800 rounded-lg px-4 py-2 flex items-center gap-1.5 transition-all hover:scale-105 shadow-md text-sm"
                          title="Completar cita"
                        >
                          <CheckCircle className="w-4 h-4 text-white" />
                          <span className="text-white font-semibold text-xs sm:text-sm">Finalizar</span>
                        </button>
                      </div>
                    </div>
                    </div> {/* fin contenido */}
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* Modal de detalles */}
      <AnimatePresence>
        {selectedAppointment && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50"
            onClick={closeModal}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-slate-800 rounded-2xl p-6 max-w-md w-full max-h-[90vh] overflow-y-auto border border-white/20"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex justify-between items-start mb-4">
                <h3 className="text-xl font-bold text-white">Detalles de la Cita</h3>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      if (isEditing) {
                        setIsEditing(false);
                        setEditForm({
                          customerName: selectedAppointment.customerName || "",
                          description: selectedAppointment.description || "",
                        });
                      } else {
                        setIsEditing(true);
                      }
                    }}
                    className={`p-1.5 rounded-lg transition-colors ${isEditing ? "bg-purple-500/20 text-purple-400 hover:bg-purple-500/30" : "text-white/60 hover:text-white hover:bg-white/10"}`}
                    title={isEditing ? "Cancelar edición" : "Editar cita"}
                  >
                    <Pencil className="w-5 h-5" />
                  </button>
                  <button
                    onClick={closeModal}
                    className="text-white/60 hover:text-white transition-colors"
                  >
                    <X className="w-6 h-6" />
                  </button>
                </div>
              </div>

              <div className="space-y-4">
                {/* Fecha */}
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-lg bg-white/5 flex items-center justify-center flex-shrink-0">
                    <Calendar className="w-5 h-5 text-white/40" />
                  </div>
                  <div>
                    <p className="text-xs text-white/50">Fecha</p>
                    <p className="text-sm font-semibold text-white">
                      {formatFechaLarga(selectedAppointment.date)}
                    </p>
                    <p className="text-xs text-white/60">{selectedAppointment.date}</p>
                  </div>
                </div>

                {/* Hora */}
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-lg bg-white/5 flex items-center justify-center flex-shrink-0">
                    <Clock className="w-5 h-5 text-white/40" />
                  </div>
                  <div>
                    <p className="text-xs text-white/50">Hora</p>
                    <p className="text-sm font-semibold text-white">
                      {formatHora(selectedAppointment.hour)}
                    </p>
                  </div>
                </div>

                {/* Cliente */}
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-lg bg-white/5 flex items-center justify-center flex-shrink-0">
                    <User className="w-5 h-5 text-white/40" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-white/50 mb-1">Cliente</p>
                    {isEditing ? (
                      <input
                        type="text"
                        value={editForm.customerName}
                        onChange={(e) => setEditForm(f => ({ ...f, customerName: e.target.value }))}
                        className="w-full bg-slate-700/60 border border-white/20 focus:border-purple-500/60 rounded-lg px-3 py-1.5 text-sm text-white placeholder-white/30 outline-none transition-colors"
                        placeholder="Nombre del cliente"
                      />
                    ) : (
                      <p className="text-sm font-semibold text-white">
                        {selectedAppointment.customerName || "Sin nombre"}
                      </p>
                    )}
                  </div>
                </div>

                {/* Descripción */}
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-lg bg-white/5 flex items-center justify-center flex-shrink-0">
                    <FileText className="w-5 h-5 text-white/40" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-white/50 mb-1">Descripción</p>
                    {isEditing ? (
                      <textarea
                        value={editForm.description}
                        onChange={(e) => setEditForm(f => ({ ...f, description: e.target.value }))}
                        rows={3}
                        className="w-full bg-slate-700/60 border border-white/20 focus:border-purple-500/60 rounded-lg px-3 py-1.5 text-sm text-white placeholder-white/30 outline-none transition-colors resize-none"
                        placeholder="Descripción de la cita"
                      />
                    ) : (
                      <p className="text-sm text-white/80 leading-relaxed">
                        {selectedAppointment.description || "Sin descripción"}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {confirmationMessage && (
                <div className={`mt-4 px-4 py-2 rounded-xl text-sm font-semibold text-center ${
                  confirmationMessage.includes('❌')
                    ? 'bg-red-500/20 text-red-300 border border-red-400/30'
                    : 'bg-green-500/20 text-green-300 border border-green-400/30'
                }`}>
                  {confirmationMessage}
                </div>
              )}

              <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-white/10">
                <button
                  onClick={closeModal}
                  className="px-4 py-2 rounded-lg border border-white/20 text-white hover:bg-white/10 transition-colors"
                >
                  Cerrar
                </button>
                {isEditing ? (
                  <button
                    onClick={handleSaveEdit}
                    disabled={editLoading}
                    className="bg-gradient-to-r from-purple-600 to-purple-700 hover:from-purple-700 hover:to-purple-800 disabled:opacity-60 px-4 py-2 rounded-lg text-white font-semibold transition-all flex items-center gap-2"
                  >
                    <Check className="w-4 h-4" />
                    {editLoading ? "Guardando..." : "Guardar"}
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      handleDelete(selectedAppointment._id || selectedAppointment.id);
                      closeModal();
                    }}
                    className="bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-700 hover:to-emerald-800 px-4 py-2 rounded-lg text-white font-semibold transition-all"
                  >
                    Finalizar Cita
                  </button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default AppointmentsList;