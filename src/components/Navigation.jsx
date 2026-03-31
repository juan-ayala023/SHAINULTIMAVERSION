import {
  Home,
  BarChart2,
  PlusCircle,
  MessageCircle,
  FileText,
  Bell,
  Settings as SettingsIcon,
  X,
  CalendarClock,
  ClipboardList,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { useMemo, useState, useEffect } from "react";
import { useAuth } from "@context/AuthContext";
import { ROLES } from "../constant/roles";
import { getEmployees } from "@services/employeesService";
import logo from "@assets/logo.png";

/* Ítems del menú con control de roles */
const ALL_ITEMS = [
  // Provider + Owner
  { icon: <Home size={20} />, label: "Inicio", to: "/dashboard/home", roles: [ROLES.PROVIDER, ROLES.OWNER] },
  { icon: <PlusCircle size={20} />, label: "Agregar movimientos", to: "/dashboard/agregar-movimiento", roles: [ROLES.PROVIDER, ROLES.OWNER] },
  { icon: <BarChart2 size={20} />, label: "Finanzas", to: "/dashboard/finanzas", roles: [ROLES.PROVIDER, ROLES.OWNER] },
  { icon: <FileText size={20} />, label: "Historial", to: "/dashboard/historial", roles: [ROLES.PROVIDER, ROLES.OWNER] },
  { icon: <CalendarClock size={20} />, label: "Agendar Citas", to: "/dashboard/agendar-cita", roles: [ROLES.PROVIDER, ROLES.OWNER] },
  { icon: <ClipboardList size={20} />, label: "Citas Agendadas", to: "/dashboard/citas", roles: [ROLES.PROVIDER, ROLES.OWNER] },
  { icon: <MessageCircle size={20} />, label: "ShainBot", to: "/dashboard/chatbot", roles: [ROLES.PROVIDER, ROLES.OWNER] },

  // ✅ Solo OWNER
  { icon: <Users size={20} />, label: "Equipo", to: "/dashboard/employees", roles: [ROLES.OWNER] },

  // Agenda / Citas

  // Configuraciones (todos)
  { icon: <SettingsIcon size={20} />, label: "Configuraciones", to: "/dashboard/configuraciones", roles: [ROLES.ADMIN, ROLES.OWNER] },

  // Solo admin
  { icon: <ShieldCheck size={20} />, label: "Portal Admin", to: "/portal-admin", roles: [ROLES.ADMIN] },
  { icon: <Users size={20} />, label: "Referidos", to: "/dashboard/referidos", roles: [ROLES.ADMIN] },
];

export const Navigation = ({ open, setOpen }) => {
  const location = useLocation();
  const { user } = useAuth() || {};
  const role = user?.role; // Ya viene normalizado por AuthContext
  const [hasTeam, setHasTeam] = useState(false);
  const [hideAgenda, setHideAgenda] = useState(() => localStorage.getItem('hideAgenda') === 'true');
  const [hideTeam, setHideTeam] = useState(() => localStorage.getItem('hideTeam') === 'true');

  // Verificar si el owner tiene equipo
  useEffect(() => {
    if (role !== ROLES.OWNER) return;
    getEmployees()
      .then((data) => setHasTeam(Array.isArray(data) && data.length > 0))
      .catch(() => setHasTeam(false));
  }, [role]);

  // Escuchar cambios del toggle de agenda desde Settings
  useEffect(() => {
    const onToggle = () => setHideAgenda(localStorage.getItem('hideAgenda') === 'true');
    window.addEventListener('agendaToggled', onToggle);
    return () => window.removeEventListener('agendaToggled', onToggle);
  }, []);

  // Escuchar cambios del toggle de equipo desde Settings
  useEffect(() => {
    const onToggle = () => setHideTeam(localStorage.getItem('hideTeam') === 'true');
    window.addEventListener('teamToggled', onToggle);
    return () => window.removeEventListener('teamToggled', onToggle);
  }, []);

  const agendaPaths = ["/dashboard/agendar-cita", "/dashboard/citas"];

  // Filtramos según el rol actual, equipo y agenda
  const navItems = useMemo(
    () => ALL_ITEMS.filter((item) => {
      if (!role || !item.roles.includes(role)) return false;
      if (item.to === "/dashboard/employees" && (!hasTeam || hideTeam)) return false;
      if (hideAgenda && agendaPaths.includes(item.to)) return false;
      return true;
    }),
    [role, hasTeam, hideAgenda, hideTeam]
  );

  const isActive = (path) =>
    location.pathname === path || location.pathname.startsWith(path + "/");

  return (
    <>
      {/* ========= DESKTOP ========= */}
      <aside className="hidden lg:flex h-screen w-60 bg-[#242222] text-white flex-col py-6 px-4 fixed" style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 1.5rem)' }}>
        <div className="flex items-center justify-between mb-10">
          <img src={logo} alt="Logo Shain" className="w-7 h-7 object-contain" />
        </div>

        <nav className="flex flex-col gap-6">
          {navItems.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={`flex items-center gap-3 text-sm transition hover:text-gradientMid1 ${
                isActive(item.to) ? "text-gradientMid1 font-semibold" : ""
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>
      </aside>

      {/* ========= MOBILE ========= */}
      {open && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-black/50 backdrop-blur-sm"
          onClick={() => setOpen(false)}
        >
          <aside
            className="absolute left-0 top-0 h-full w-60 bg-[#242222] text-white flex flex-col py-6 px-4 z-50"
            style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 1.5rem)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-10">
              <img src={logo} alt="Logo Shain" className="w-7 h-7 object-contain" />
              <button
                className="text-zinc-400 hover:text-white"
                onClick={() => setOpen(false)}
              >
                <X size={20} />
              </button>
            </div>

            <nav className="flex flex-col gap-6">
              {navItems.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setOpen(false)}
                  className={`flex items-center gap-3 text-sm transition hover:text-gradientMid1 ${
                    isActive(item.to) ? "text-gradientMid1 font-semibold" : ""
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </Link>
              ))}
            </nav>
          </aside>
        </div>
      )}
    </>
  );
};

export default Navigation;
