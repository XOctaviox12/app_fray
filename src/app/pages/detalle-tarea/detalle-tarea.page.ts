import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AlertController, ToastController } from '@ionic/angular';
import { SesionService } from '../../services/sesion.service';
import { CloudinaryService } from '../../services/cloudinary.service';
import { VisorArchivosService } from '../../services/visor-archivos.service';
import { environment } from 'src/environments/environment';

interface ArchivoSubido { name: string; url: string; }

interface Entrega {
  id: number;
  archivo: string;
  comentario: string;
  estado: string;
  calificacion: number | null;
  feedback: string;
  entregada_en: string;
  calificada_en: string | null;
  alumno_id: number;
  tarea_id: number;
}

interface AlumnoEntregaRow {
  alumno_id: number;
  alumno_nombre: string;
  entrega: Entrega | null;
  calificacionEdit: number | null;
  feedbackEdit: string;
  guardando: boolean;
}

interface Comentario {
  id: number;
  texto: string;
  creado_en: string;
  autor_id: number;
  tarea_id: number;
  autor_nombre: string;
  autor_rol: string;
  editando?: boolean;
  textoEdit?: string;
}

interface TareaDetalle {
  id: number; titulo: string; descripcion: string; fecha_entrega: string;
  materia_id: number; materia_nombre: string;
  grupo_id: number; grupo_nombre: string;
  archivos: ArchivoSubido[]; publicada: boolean; docente_id: number;
}

const ESTADO_ENTREGADA = 'ENTREGADA';
const ESTADO_CALIFICADA = 'CALIFICADA';
const MAX_MB = 20;
const EXT_BAN = ['exe', 'bat', 'sh', 'cmd', 'msi'];

@Component({
  standalone: false,
  selector: 'app-detalle-tarea',
  templateUrl: './detalle-tarea.page.html',
  styleUrls: ['./detalle-tarea.page.scss'],
})
export class DetalleTareaPage implements OnInit {

  tareaId!: number;
  tarea: TareaDetalle | null = null;
  cargando = true;
  error: string | null = null;

  // ── Docente: entregas ──
  entregasAlumnos: AlumnoEntregaRow[] = [];
  totalAlumnos = 0;
  totalEntregas = 0;
  totalCalificadas = 0;

  // ── Alumno: mi entrega ──
  entregaPropia: Entrega | null = null;
  mostrarFormEntrega = false;
  comentarioEntrega = '';
  archivoEntregaSeleccionado: File | null = null;
  subiendoEntrega = false;
  progresoEntrega = 0;
  errorEntrega = '';

  // ── Comentarios (ambos roles) ──
  comentarios: Comentario[] = [];
  nuevoComentario = '';
  enviandoComentario = false;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private sesion: SesionService,
    private cloudinary: CloudinaryService,
    private alertCtrl: AlertController,
    private toastCtrl: ToastController,
    private visorArchivos: VisorArchivosService,
  ) {}

  get esDocente(): boolean { return this.sesion.esDocente(); }
  get esAlumno(): boolean { return this.sesion.esAlumno(); }
  get fechaMinima(): string {
    const hoy = new Date();
    const y = hoy.getFullYear();
    const m = String(hoy.getMonth() + 1).padStart(2, '0');
    const d = String(hoy.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  ngOnInit() {
    this.actualizarIdDesdeRuta();
  }

  ionViewWillEnter() {
    this.actualizarIdDesdeRuta();
    if (this.tareaId) this.cargarTodo();
  }

  get fechaLimiteTieneHora(): boolean {
    return /[T ]\d{2}:\d{2}/.test(this.tarea?.fecha_entrega || '');
  }

  get fechaLimiteParaMostrar(): Date | string {
    const raw = this.tarea?.fecha_entrega || '';
    const soloFecha = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
    return soloFecha
      ? new Date(Number(soloFecha[1]), Number(soloFecha[2]) - 1, Number(soloFecha[3]), 12)
      : raw;
  }

  private actualizarIdDesdeRuta() {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!Number.isSafeInteger(id) || id <= 0) {
      this.tareaId = 0;
      this.tarea = null;
      this.error = 'Identificador de tarea inválido.';
      this.cargando = false;
      return;
    }
    this.tareaId = id;
  }

  async cargarTodo() {
    this.cargando = true;
    this.error = null;
    this.entregasAlumnos = [];
    this.entregaPropia = null;
    try {
      await this.cargarTarea();
      if (!this.tarea) throw new Error('No se encontró la tarea.');
      if (this.esDocente) await this.cargarEntregas();
      else if (this.esAlumno) await this.cargarMiEntrega();
      await this.cargarComentarios();
    } catch (e: any) {
      this.error = `No se pudo cargar la tarea. ${e?.message || 'Verifica tu conexión.'}`;
    } finally {
      this.cargando = false;
    }
  }

  async doRefresh(ev: any) {
    try { await this.cargarTodo(); }
    finally { ev?.target?.complete(); }
  }

  // ─────────────────────────────────────────────
  // TAREA
  // ─────────────────────────────────────────────
  async cargarTarea() {
    const token = this.sesion.usuario?.token || this.sesion.tutor?.token;
    if (!token) throw new Error('Tu sesión expiró. Inicia sesión de nuevo.');
    const { data: filas, error } = await this.sesion.supabase.rpc('leer_tarea_detalle', {
      p_token: token,
      p_tarea_id: this.tareaId,
    });
    if (error) throw error;
    const t: any = filas?.[0] || null;
    if (!t) { this.tarea = null; return; }
    this.tarea = {
      id: t.id,
      titulo: t.titulo,
      descripcion: t.descripcion || '',
      fecha_entrega: t.fecha_entrega,
      materia_id: t.asignatura_id,
      materia_nombre: t.academic_asignatura?.nombre || '—',
      grupo_id: t.grupo_id,
      grupo_nombre: this.formatGrupo(t.academic_grupo),
      archivos: this.parseArchivos(t.archivo),
      publicada: t.publicada,
      docente_id: t.docente_id,
    };
  }

  formatGrupo(g: any): string {
    if (!g) return '—';
    return g.aula ? `${g.grado}° ${g.nombre} — Aula ${g.aula}` : `${g.grado}° ${g.nombre}`;
  }

  private parseArchivos(raw: string | null): ArchivoSubido[] {
    if (!raw) return [];
    if (Array.isArray(raw)) return raw;
    try { return JSON.parse(raw); } catch { return []; }
  }

  esVencida(): boolean {
    const limite = this.obtenerFechaLimite();
    return !!limite && Date.now() > limite.getTime();
  }

  esCalificada(entrega: Entrega | null | undefined): boolean {
    return (entrega?.estado || '').toUpperCase() === ESTADO_CALIFICADA;
  }

  /** Solo se bloquea cuando ya fue calificada. Vencida YA NO bloquea: se permite entregar tarde. */
  tareaBloqueada(): boolean {
    return this.esCalificada(this.entregaPropia);
  }

  /** True si la entrega se hizo después de la fecha y hora límite. */
  esEntregaTardia(entrega: Entrega | null | undefined): boolean {
    if (!entrega || !this.tarea || !entrega.entregada_en) return false;
    const entregadaEn = new Date(entrega.entregada_en);
    const limite = this.obtenerFechaLimite();
    if (Number.isNaN(entregadaEn.getTime()) || !limite) return false;
    return entregadaEn.getTime() > limite.getTime();
  }

  private obtenerFechaLimite(): Date | null {
    const raw = this.tarea?.fecha_entrega;
    if (!raw) return null;
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
    if (match) {
      // Una fecha sin hora sigue vigente hasta el final de ese día local.
      return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 23, 59, 59, 999);
    }
    const fecha = new Date(raw);
    return Number.isNaN(fecha.getTime()) ? null : fecha;
  }

  // ─────────────────────────────────────────────
  // DOCENTE: ENTREGAS
  // ─────────────────────────────────────────────
  async cargarEntregas() {
    if (!this.tarea) return;
    try {
      const { data: alumnos, error: eAl } = await this.sesion.supabase
        .rpc('alumnos_por_grupos', { p_token: this.sesion.usuario?.token, p_grupo_ids: [this.tarea.grupo_id] });
      if (eAl) throw eAl;

      const { data: entregas, error: eEnt } = await this.sesion.supabase
        .rpc('entregas_de_tarea_docente', { p_token: this.sesion.usuario?.token, p_tarea_id: this.tarea.id });
      if (eEnt) throw eEnt;

      const porAlumno = new Map<number, Entrega>();
      (entregas || []).forEach((e: any) => porAlumno.set(e.alumno_id, e));

      this.entregasAlumnos = (alumnos || [])
        .map((a: any) => {
          const entrega = porAlumno.get(a.id) || null;
          return {
            alumno_id: a.id,
            alumno_nombre: `${a.first_name} ${a.last_name}`.trim(),
            entrega,
            calificacionEdit: entrega?.calificacion ?? null,
            feedbackEdit: entrega?.feedback || '',
            guardando: false,
          } as AlumnoEntregaRow;
        })
        .sort((a: AlumnoEntregaRow, b: AlumnoEntregaRow) => {
          if (!!a.entrega === !!b.entrega) return a.alumno_nombre.localeCompare(b.alumno_nombre);
          return a.entrega ? -1 : 1;
        });

      this.totalAlumnos = alumnos?.length || 0;
      this.totalEntregas = entregas?.length || 0;
      this.totalCalificadas = (entregas || []).filter((e: any) => this.esCalificada(e)).length;
    } catch (e: any) {
      throw new Error(`No se pudieron cargar las entregas: ${e?.message || e}`);
    }
  }

  async guardarCalificacion(row: AlumnoEntregaRow) {
    if (!row.entrega) return;
    const nota = Number(row.calificacionEdit);
    if (row.calificacionEdit == null || !Number.isFinite(nota) || nota < 0 || nota > 10) {
      this.toast('La calificación debe ser entre 0 y 10.', 'warning');
      return;
    }
    row.guardando = true;
    try {
      const token = this.sesion.usuario?.token || this.sesion.tutor?.token;
      const { error } = await this.sesion.supabase
        .rpc('calificar_entrega_tarea', {
          p_token: token,
          p_entrega_id: row.entrega.id,
          p_calificacion: nota,
          p_feedback: (row.feedbackEdit || '').trim(),
        });
      if (error) throw error;

      const eraCalificada = this.esCalificada(row.entrega);
      row.entrega = {
        ...row.entrega,
        calificacion: nota,
        feedback: (row.feedbackEdit || '').trim(),
        estado: ESTADO_CALIFICADA,
        calificada_en: new Date().toISOString(),
      };
      if (!eraCalificada) this.totalCalificadas++;

      this.toast('Calificación guardada.', 'success');
    } catch (e: any) {
      this.toast(`No se pudo guardar: ${e.message}`, 'danger');
    } finally {
      row.guardando = false;
    }
  }

  // ─────────────────────────────────────────────
  // ALUMNO: MI ENTREGA
  // ─────────────────────────────────────────────
  async cargarMiEntrega() {
    if (!this.tarea) return;
    try {
      const { data: entregas, error } = await this.sesion.supabase
        .rpc('entregas_propias_de_tareas', { p_token: this.sesion.usuario?.token, p_tarea_ids: [this.tarea.id] });
      if (error) throw error;
      this.entregaPropia = entregas && entregas.length ? entregas[0] : null;
    } catch (e: any) {
      throw new Error(`No se pudo cargar tu entrega: ${e?.message || e}`);
    }
  }

  toggleFormEntrega() {
    this.mostrarFormEntrega = !this.mostrarFormEntrega;
    if (this.mostrarFormEntrega) {
      this.comentarioEntrega = this.entregaPropia?.comentario || '';
      this.archivoEntregaSeleccionado = null;
      this.errorEntrega = '';
    }
  }

  onArchivoEntregaSeleccionado(ev: Event) {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    const err = this.validar(file);
    if (err) { this.errorEntrega = err; input.value = ''; return; }
    this.archivoEntregaSeleccionado = file;
    this.errorEntrega = '';
  }

  private validar(file: File): string | null {
    if (file.size / 1048576 > MAX_MB) return `Supera ${MAX_MB}MB.`;
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (EXT_BAN.includes(ext)) return 'Tipo de archivo no permitido.';
    return null;
  }

  esTardia(): boolean {
    return this.esEntregaTardia(this.entregaPropia);
  }

  async enviarEntrega() {
    if (!this.tarea) return;
    if (this.tareaBloqueada()) {
      this.errorEntrega = 'Esta tarea ya fue calificada, no puedes modificar tu entrega.';
      this.mostrarFormEntrega = false;
      return;
    }
    if (!this.archivoEntregaSeleccionado && !this.entregaPropia) {
      this.errorEntrega = 'Adjunta un archivo para entregar.';
      return;
    }
    this.subiendoEntrega = true;
    this.progresoEntrega = 0;
    this.errorEntrega = '';

    try {
      let archivoUrl = this.entregaPropia?.archivo || '';
      if (this.archivoEntregaSeleccionado) {
        const subido = await this.cloudinary.subirArchivo(
          this.archivoEntregaSeleccionado,
          pct => this.progresoEntrega = pct
        );
        archivoUrl = subido.url;
      }

      const comentario = (this.comentarioEntrega || '').trim();
      const token = this.sesion.usuario?.token;
      if (!token) throw new Error('Tu sesión expiró. Inicia sesión de nuevo.');
      const { data, error } = await this.sesion.supabase
        .rpc('guardar_entrega_tarea', {
          p_token: token,
          p_tarea_id: this.tarea.id,
          p_archivo: archivoUrl,
          p_comentario: comentario,
        });
      if (error) throw error;
      if (!data) throw new Error('No se pudo confirmar el registro de la entrega.');
      this.entregaPropia = data;

      this.mostrarFormEntrega = false;
      this.toast(
        this.esTardia() ? 'Tarea entregada con retraso.' : 'Tarea entregada.',
        this.esTardia() ? 'warning' : 'success'
      );
    } catch (e: any) {
      this.errorEntrega = `No se pudo entregar: ${e.message}`;
    } finally {
      this.subiendoEntrega = false;
    }
  }

  // ─────────────────────────────────────────────
  // COMENTARIOS (ambos roles)
  // ─────────────────────────────────────────────
  private async cargarComentarios() {
    const token = this.sesion.usuario?.token || this.sesion.tutor?.token;
    const tareaId = this.tarea?.id;

    if (!token || !tareaId) return;

    try {
      const { data, error } = await this.sesion.supabase.rpc(
        'comentarios_tarea',
        { p_token: token, p_tarea_id: tareaId }
      );

      if (error) throw error;
      this.comentarios = data || [];
    } catch (e: any) {
      console.error('Error cargando comentarios:', e.message);
    }
  }

  async agregarComentario() {
    const texto = this.nuevoComentario.trim();
    if (!texto || !this.tarea) return;
    this.enviandoComentario = true;
    try {
      const token = this.sesion.usuario?.token || this.sesion.tutor?.token;
      const { error } = await this.sesion.supabase
        .rpc('crear_comentario_tarea', { p_token: token, p_tarea_id: this.tarea.id, p_texto: texto });
      if (error) throw error;

      // No confíes en data — recarga los comentarios completos
      this.nuevoComentario = '';
      await this.cargarComentarios();

    } catch (e: any) {
      this.toast(`No se pudo enviar el comentario: ${e.message}`, 'danger');
    } finally {
      this.enviandoComentario = false;
    }
  }

  toggleEditarComentario(c: Comentario) {
    c.editando = !c.editando;
    if (c.editando) c.textoEdit = c.texto;
  }

  esMiComentario(c: Comentario): boolean {
    const miId = this.sesion.usuario?.id ?? this.sesion.tutor?.id;
    return !!miId && c.autor_id === miId;
  }

  async guardarEdicionComentario(c: Comentario) {
    const texto = (c.textoEdit || '').trim();
    if (!texto) return;
    try {
      const token = this.sesion.usuario?.token || this.sesion.tutor?.token;
      const { error } = await this.sesion.supabase
        .rpc('editar_comentario_tarea', { p_token: token, p_comentario_id: c.id, p_texto: texto });
      if (error) throw error;
      c.texto = texto;
      c.editando = false;
    } catch (e: any) {
      this.toast(`No se pudo editar: ${e.message}`, 'danger');
    }
  }

  async eliminarComentario(c: Comentario) {
    const a = await this.alertCtrl.create({
      header: 'Eliminar comentario',
      message: '¿Eliminar este comentario?',
      buttons: [{ text: 'Cancelar', role: 'cancel' }, {
        text: 'Eliminar', role: 'destructive',
        handler: async () => {
          try {
            const token = this.sesion.usuario?.token || this.sesion.tutor?.token;
            const { error } = await this.sesion.supabase.rpc('eliminar_comentario_tarea', { p_token: token, p_comentario_id: c.id });
            if (error) throw error;
            this.comentarios = this.comentarios.filter(x => x.id !== c.id);
            this.toast('Comentario eliminado.', 'success');
          } catch (e: any) {
            this.toast(`No se pudo eliminar: ${e.message}`, 'danger');
          }
        }
      }],
    });
    await a.present();
  }

  // ─────────────────────────────────────────────
  // COMPARTIDOS
  // ─────────────────────────────────────────────
  getFileIcon(name: string): string {
    const ext = name.split('.').pop()?.toLowerCase();
    const m: Record<string, string> = { pdf: 'document-text-outline', doc: 'reader-outline', docx: 'reader-outline', jpg: 'image-outline', jpeg: 'image-outline', png: 'image-outline', mp4: 'videocam-outline', mov: 'videocam-outline', zip: 'archive-outline', rar: 'archive-outline' };
    return m[ext || ''] || 'document-outline';
  }

  volver() {
    this.router.navigate(['/tareas']);
  }

  private async toast(msg: string, color: string) {
    const t = await this.toastCtrl.create({ message: msg, duration: 2500, color, position: 'bottom' });
    await t.present();
  }

  abrirArchivo(url: string) {
    const normalizada = this.urlArchivo(url);
    if (normalizada) this.visorArchivos.abrir(normalizada);
  }

  urlArchivo(raw: string | null | undefined): string {
    if (!raw) return '';
    const idx = raw.indexOf('http');
    if (idx > 0) return raw.slice(idx);
    if (idx === 0) return raw;

    const cloudName = (environment as any).cloudinaryCloudName;
    if (cloudName) {
      const rutaLimpia = raw.replace(/^\/+/, '');
      return `https://res.cloudinary.com/${cloudName}/${rutaLimpia}`;
    }
    return raw;
  }
}
