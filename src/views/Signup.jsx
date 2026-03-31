import { useState, useEffect } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { registerRequest } from '@services/authService';
import logo from '@assets/logo.png';
import bgImage from '@assets/fondo.png';
import { Info } from 'lucide-react';

export const Signup = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const [form, setForm] = useState({
    name: '',
    lastName: '',
    role: '',
    username: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    acceptedTerms: false,
    referredByCode: '',
    businessCode: '',
  });

  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [loading, setLoading] = useState(false);

  const setField = (name, value) => {
    setForm(prev => ({ ...prev, [name]: value }));
    setErrors(prev => ({ ...prev, [name]: undefined }));
    setServerError('');
  };

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const ref =
      params.get('ref') ||
      params.get('referral') ||
      params.get('codigo') ||
      params.get('codigoReferido') ||
      '';
    if (ref) setField('referredByCode', ref.trim());
  }, [location.search]);

  const validate = (values) => {
    const e = {};
    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const phoneRe = /^[0-9+\s()-]{6,}$/;
    const refRe = /^[A-Z0-9-]{4,16}$/i;

    if (!values.name.trim()) e.name = 'Nombre es obligatorio.';
    if (!values.lastName.trim()) e.lastName = 'Apellido es obligatorio.';
    if (!values.role.trim()) e.role = 'Rol es obligatorio.';
    if (!values.username.trim()) e.username = 'Nombre de usuario es obligatorio.';
    if (!values.email.trim()) e.email = 'Correo es obligatorio.';
    else if (!emailRe.test(values.email)) e.email = 'Correo no es válido.';
    if (!values.phone.trim()) e.phone = 'Teléfono es obligatorio.';
    else if (!phoneRe.test(values.phone)) e.phone = 'Teléfono no es válido.';
    if (!values.password) e.password = 'Contraseña es obligatoria.';
    else if (values.password.length < 6) e.password = 'Mínimo 6 caracteres.';
    if (!values.confirmPassword) e.confirmPassword = 'Confirma tu contraseña.';
    else if (values.password !== values.confirmPassword)
      e.confirmPassword = 'Las contraseñas no coinciden.';
    if (!values.acceptedTerms)
      e.acceptedTerms = 'Debes aceptar los términos y condiciones.';
    if (values.referredByCode && !refRe.test(values.referredByCode.trim())) {
      e.referredByCode = 'Código inválido (4–16 caracteres alfanuméricos).';
    }

    // Validación: código de negocio obligatorio para prestadores de servicios
    if (values.role === 'prestador_servicios') {
      if (!values.businessCode || !values.businessCode.trim()) {
        e.businessCode = 'El código del negocio es obligatorio para profesionales.';
      }
    }

    return e;
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    if (name === 'role') {
      const newRole = value;
      setForm(prev => ({ 
        ...prev, 
        role: newRole, 
        businessCode: newRole !== 'prestador_servicios' ? '' : prev.businessCode 
      }));
      setErrors(prev => ({ ...prev, [name]: undefined, businessCode: undefined }));
      setServerError('');
      return;
    }
    setField(name, type === 'checkbox' ? checked : value);
  };

  const handleBlur = (e) => {
    const { name } = e.target;
    const fieldErrors = validate(form);
    if (fieldErrors[name]) {
      setErrors(prev => ({ ...prev, [name]: fieldErrors[name] }));
    }
  };

  const handleServerError = (axiosError) => {
    const res = axiosError?.response;
    if (!res) {
      setServerError(axiosError?.message || 'Ocurrió un error inesperado.');
      return;
    }

    const { status, data } = res;
    const newFieldErrors = { ...errors };
    const message = data?.message || data?.error || data?.msg;

    if (data?.errors) {
      if (Array.isArray(data.errors)) {
        data.errors.forEach((it) => {
          const field = it.field || it.param || it.path;
          const msg = it.message || it.msg || it.error || 'Dato inválido.';
          if (field) newFieldErrors[field] = msg;
        });
      } else if (typeof data.errors === 'object') {
        Object.keys(data.errors).forEach((k) => { newFieldErrors[k] = data.errors[k]; });
      }
    }

    if (status === 400) {
      if (message && Object.keys(newFieldErrors).length === 0) {
        const lower = String(message).toLowerCase();
        if (lower.includes('correo') || lower.includes('email')) newFieldErrors.email = message;
        else if (lower.includes('usuario') || lower.includes('user')) newFieldErrors.username = message;
        else if (lower.includes('tel') || lower.includes('phone') || lower.includes('telefono')) newFieldErrors.phone = message;
        else if (lower.includes('contraseña') || lower.includes('password')) newFieldErrors.password = message;
        else if (lower.includes('negocio') || lower.includes('business')) newFieldErrors.businessCode = message;
        else if (lower.includes('refer')) newFieldErrors.referredByCode = message;
        else setServerError(message);
      }
      setErrors(prev => ({ ...prev, ...newFieldErrors }));
      if (!message && Object.keys(newFieldErrors).length === 0) {
        setServerError('Datos inválidos. Revisa los campos.');
      }
      return;
    }

    if (status === 409) { setServerError(message || 'Conflicto: datos ya existentes.'); return; }
    if (status >= 500) { setServerError('Servidor no disponible. Intenta de nuevo.'); return; }
    setServerError(message || 'No se pudo completar el registro.');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');

    const cleanedForm = { ...form };
    Object.keys(cleanedForm).forEach((key) => {
      if (cleanedForm[key] === undefined || cleanedForm[key] === null) {
        cleanedForm[key] = '';
      } else if (typeof cleanedForm[key] === 'boolean') {
        // mantener booleanos
      } else {
        cleanedForm[key] = String(cleanedForm[key]);
      }
    });

    const fieldErrors = validate(cleanedForm);
    if (Object.keys(fieldErrors).length) {
      setErrors(fieldErrors);
      return;
    }

    const payload = {
      name: cleanedForm.name,
      lastName: cleanedForm.lastName,
      role: cleanedForm.role,
      username: cleanedForm.username,
      email: cleanedForm.email,
      phone: cleanedForm.phone,
      password: cleanedForm.password,
      confirmPassword: cleanedForm.confirmPassword,
      acceptedTerms: Boolean(cleanedForm.acceptedTerms),
      referredByCode: cleanedForm.referredByCode || '',
      businessCode: cleanedForm.businessCode || '',
    };

    try {
      setLoading(true);
      const res = await registerRequest(payload);

      const token = res?.token || res?.data?.token || res?.accessToken || null;
      if (token) {
        try { localStorage.setItem('token_shain', token); } catch {} 
      }

      alert('✅ Cuenta creada con éxito');
      navigate('/');
    } catch (err) {
      handleServerError(err);
    } finally {
      setLoading(false);
    }
  };

  const inputBase =
    'w-full bg-white/10 px-4 py-2 rounded placeholder-white/70 focus:outline-none focus:ring-2 focus:ring-purple-400/60 transition';
  const inputWithError = 'ring-2 ring-red-400 focus:ring-red-400';

  const hasError = (name) => Boolean(errors[name]);
  const isSubmitDisabled = loading;

  return (
    <div className="min-h-screen w-full flex text-white bg-gradient-to-r from-[#3e0b5f] to-[#12002e]">
      {/* Panel izquierdo - Formulario */}
      <div className="w-full md:w-1/2 flex flex-col justify-center items-start px-10 py-12 relative bg-[#4B0D69] rounded-r-[30px] shadow-lg">
        <div className="absolute top-0 left-0 w-full h-full bg-[#2b0c4a]/30 rounded-r-[30px] pointer-events-none" />
        <div className="z-10 w-full max-w-md">
          <h1 className="text-4xl font-bold mb-2">Bienvenido</h1>
          <p className="mb-6 text-white/80">Nos alegra verte por aquí</p>
          <h2 className="text-2xl font-bold mb-4">
            Crea tu cuenta <span className="text-[#a58fff]">Shain</span>
          </h2>

          {serverError && (
            <div className="mb-4 rounded bg-red-500/15 border border-red-500/30 text-red-200 px-3 py-2 text-sm">
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex gap-2">
              <div className="w-1/2">
                <input
                  name="name"
                  placeholder="Nombre"
                  value={form.name}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  className={`${inputBase} ${hasError('name') ? inputWithError : ''}`}
                />
                {hasError('name') && <p className="text-red-300 text-xs mt-1">{errors.name}</p>}
              </div>
              <div className="w-1/2">
                <input
                  name="lastName"
                  placeholder="Apellido"
                  value={form.lastName}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  className={`${inputBase} ${hasError('lastName') ? inputWithError : ''}`}
                />
                {hasError('lastName') && <p className="text-red-300 text-xs mt-1">{errors.lastName}</p>}
              </div>
            </div>

            {/* Dropdown para el rol */}
            <select
              name="role"
              value={form.role}
              onChange={handleChange}
              onBlur={handleBlur}
              className={`w-full bg-purple-600 text-white border-2 border-purple-700 rounded-md py-2 px-4 appearance-none focus:outline-none focus:ring-2 focus:ring-purple-300 focus:border-purple-500 mt-2 transition ease-in-out duration-300 ${hasError('role') ? 'ring-2 ring-red-400 focus:ring-red-400' : ''}`}
            >
              <option value="">Seleccione un rol</option>
              <option value="prestador_servicios">Empleado</option>
              <option value="propietario_negocio">Propietario de negocio</option>
            </select>
            {hasError('role') && <p className="text-red-300 text-xs -mt-2">{errors.role}</p>}

            {/* Código del negocio: solo visible si se elige "Prestador de servicios" */}
            {form.role === 'prestador_servicios' && (
              <div className="space-y-2">
                {/* Mensaje informativo */}
                <div className="flex items-start gap-2 p-3 rounded-lg bg-blue-500/15 border border-blue-400/30">
                  <Info className="w-5 h-5 text-blue-400 flex-shrink-0 mt-0.5" />
                  <div className="text-sm text-blue-200">
                    <p className="font-medium mb-1">¿Qué es el código del negocio?</p>
                    <p className="text-blue-200/80">
                      Es un código único que te proporciona el propietario del negocio donde trabajas. 
                      Este código es <span className="font-semibold text-blue-100">obligatorio</span> para 
                      vincular tu cuenta como profesional. Si no lo tienes, solicítalo a tu empleador.
                    </p>
                  </div>
                </div>

                <div>
                  <input
                    name="businessCode"
                    placeholder="Código del negocio (obligatorio)"
                    value={form.businessCode}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    className={`${inputBase} ${hasError('businessCode') ? inputWithError : ''}`}
                  />
                  {hasError('businessCode') && (
                    <p className="text-red-300 text-xs mt-1">{errors.businessCode}</p>
                  )}
                </div>
              </div>
            )}

            <input
              name="username"
              placeholder="Nombre de usuario"
              value={form.username}
              onChange={handleChange}
              onBlur={handleBlur}
              className={`${inputBase} ${hasError('username') ? inputWithError : ''}`}
            />
            {hasError('username') && <p className="text-red-300 text-xs -mt-2">{errors.username}</p>}

            <input
              type="email"
              name="email"
              placeholder="Correo electrónico"
              value={form.email}
              onChange={handleChange}
              onBlur={handleBlur}
              className={`${inputBase} ${hasError('email') ? inputWithError : ''}`}
            />
            {hasError('email') && <p className="text-red-300 text-xs -mt-2">{errors.email}</p>}

            <input
              name="phone"
              placeholder="Teléfono"
              value={form.phone}
              onChange={handleChange}
              onBlur={handleBlur}
              className={`${inputBase} ${hasError('phone') ? inputWithError : ''}`}
            />
            {hasError('phone') && <p className="text-red-300 text-xs -mt-2">{errors.phone}</p>}

            {/* Código de referido */}
            <div>
              <input
                name="referredByCode"
                placeholder="Código de invitación (opcional)"
                value={form.referredByCode}
                onChange={handleChange}
                onBlur={handleBlur}
                className={`${inputBase} ${hasError('referredByCode') ? inputWithError : ''}`}
              />
              {hasError('referredByCode') ? (
                <p className="text-red-300 text-xs mt-1">{errors.referredByCode}</p>
              ) : (
                <p className="text-white/60 text-xs mt-1">
                  Si alguien te invitó a usar Shain, ingresa aquí su código.
                </p>
              )}
            </div>

            <input
              type="password"
              name="password"
              placeholder="Contraseña"
              value={form.password}
              onChange={handleChange}
              onBlur={handleBlur}
              className={`${inputBase} ${hasError('password') ? inputWithError : ''}`}
              autoComplete="new-password"
            />
            {hasError('password') && <p className="text-red-300 text-xs -mt-2">{errors.password}</p>}

            <input
              type="password"
              name="confirmPassword"
              placeholder="Confirmar Contraseña"
              value={form.confirmPassword}
              onChange={handleChange}
              onBlur={handleBlur}
              className={`${inputBase} ${hasError('confirmPassword') ? inputWithError : ''}`}
              autoComplete="new-password"
            />
            {hasError('confirmPassword') && (
              <p className="text-red-300 text-xs -mt-2">{errors.confirmPassword}</p>
            )}

            <label className="flex items-center gap-2 text-sm mt-2">
              <input
                type="checkbox"
                name="acceptedTerms"
                checked={form.acceptedTerms}
                onChange={handleChange}
                onBlur={handleBlur}
                className="accent-pink-500"
              />
              <span>
                Acepto los{' '}
                <a href="#" className="underline text-pink-400">
                  Términos y Condiciones
                </a>
              </span>
            </label>
            {hasError('acceptedTerms') && (
              <p className="text-red-300 text-xs -mt-2">{errors.acceptedTerms}</p>
            )}

            <button
              type="submit"
              disabled={isSubmitDisabled}
              className="bg-gradient-to-r from-pink-500 to-purple-600 hover:opacity-90 px-6 py-2 rounded font-semibold w-full mt-2 shadow-lg disabled:opacity-50"
            >
              {loading ? 'Creando cuenta...' : 'Crear Cuenta'}
            </button>
          </form>

          <p className="text-sm mt-6">
            ¿Ya tienes una cuenta?{' '}
            <Link to="/" className="underline text-pink-400">
              Inicia sesión
            </Link>
          </p>
        </div>
      </div>

      {/* Panel derecho con imagen */}
      <div
        className="hidden md:flex md:w-1/2 bg-cover bg-center relative"
        style={{ backgroundImage: `url(${bgImage})` }}
      >
        <div className="absolute top-0 right-0 p-6">
          <img src={logo} alt="Shain logo" className="h-10" />
        </div>
      </div>
    </div>
  );
};

export default Signup;