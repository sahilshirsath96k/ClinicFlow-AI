import type { Pool, PoolClient } from 'pg';
import type {
  AppointmentDetail,
  AppointmentStatus,
  AuditLogRecord,
  AuthUser,
  ConsultationNoteRecord,
  DoctorSlotRecord,
  DoctorSummaryContent,
  DoctorWithUser,
  PatientSummaryRecord,
  PatientWithUser,
  SlotStatus,
  SymptomRecord,
  UserRecord,
} from '../../shared/types.js';
import { AppError, ConflictError, ForbiddenError, NotFoundError } from '../utils/errors.js';
import { todayClinicDateKey, toClinicDateKey } from '../utils/timezone.js';
import type { ClinicRepository, CreateDoctorInput, CreatePatientInput, CreateSymptomInput } from './types.js';

export class PostgresRepository implements ClinicRepository {
  public readonly mode = 'postgres' as const;
  private pool: Pool;

  constructor(pool: Pool) {
    this.pool = pool;
  }

  private async withTx<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await fn(client);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  private mapAppointmentRow(r: Record<string, unknown>): AppointmentDetail {
    return {
      id: String(r.id),
      patientId: String(r.patient_id),
      doctorId: String(r.doctor_id),
      slotId: String(r.slot_id),
      status: r.status as AppointmentStatus,
      createdAt: new Date(String(r.created_at)).toISOString(),
      patientName: String(r.patient_name ?? ''),
      patientEmail: String(r.patient_email ?? ''),
      patientPhone: String(r.patient_phone ?? ''),
      patientDob: r.patient_dob ? String(r.patient_dob).slice(0, 10) : '',
      doctorName: String(r.doctor_name ?? ''),
      doctorSpecialization: String(r.doctor_specialization ?? ''),
      doctorQualification: String(r.doctor_qualification ?? ''),
      doctorAvatarUrl: String(r.doctor_avatar_url ?? ''),
      startTime: new Date(String(r.start_time)).toISOString(),
      endTime: new Date(String(r.end_time)).toISOString(),
      hasSymptoms: Number(r.symptoms_count ?? 0) > 0,
      hasSummary: Boolean(r.summary_status),
      summaryStatus: (r.summary_status as AppointmentDetail['summaryStatus']) ?? null,
      escalationStatus: (r.escalation_status as AppointmentDetail['escalationStatus']) ?? null,
      notesCount: Number(r.notes_count ?? 0),
    };
  }

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    const { rows } = await this.pool.query(
      `SELECT u.*, p.id AS patient_id, d.id AS doctor_id
       FROM users u
       LEFT JOIN patients p ON p.user_id = u.id
       LEFT JOIN doctors d ON d.user_id = u.id
       WHERE LOWER(u.email) = LOWER($1)
       LIMIT 1`,
      [email.trim()]
    );
    if (!rows[0]) return null;
    const r = rows[0];
    return {
      id: r.id,
      fullName: r.full_name,
      email: r.email,
      passwordHash: r.password_hash,
      role: r.role,
      isActive: r.is_active,
      createdAt: new Date(r.created_at).toISOString(),
      patientId: r.patient_id ?? undefined,
      doctorId: r.doctor_id ?? undefined,
    };
  }

  async findUserById(id: string): Promise<AuthUser | null> {
    const { rows } = await this.pool.query(
      `SELECT u.id, u.full_name, u.email, u.role, u.is_active, u.created_at,
              p.id AS patient_id, d.id AS doctor_id
       FROM users u
       LEFT JOIN patients p ON p.user_id = u.id
       LEFT JOIN doctors d ON d.user_id = u.id
       WHERE u.id = $1
       LIMIT 1`,
      [id]
    );
    if (!rows[0]) return null;
    const r = rows[0];
    return {
      id: r.id,
      fullName: r.full_name,
      email: r.email,
      role: r.role,
      isActive: r.is_active,
      createdAt: new Date(r.created_at).toISOString(),
      patientId: r.patient_id ?? undefined,
      doctorId: r.doctor_id ?? undefined,
    };
  }

  async createPatientUser(input: CreatePatientInput): Promise<AuthUser> {
    return this.withTx(async (client) => {
      const existing = await client.query('SELECT id FROM users WHERE LOWER(email) = LOWER($1)', [
        input.email.trim(),
      ]);
      if (existing.rows.length > 0) {
        throw new ConflictError('An account with this email already exists');
      }
      const userRes = await client.query(
        `INSERT INTO users (full_name, email, password_hash, role)
         VALUES ($1, $2, $3, 'patient')
         RETURNING id, full_name, email, role, is_active, created_at`,
        [input.fullName.trim(), input.email.trim().toLowerCase(), input.passwordHash]
      );
      const u = userRes.rows[0];
      const patRes = await client.query(
        `INSERT INTO patients (user_id, phone, date_of_birth)
         VALUES ($1, $2, $3)
         RETURNING id`,
        [u.id, input.phone.trim(), input.dateOfBirth]
      );
      return {
        id: u.id,
        fullName: u.full_name,
        email: u.email,
        role: u.role,
        isActive: u.is_active,
        createdAt: new Date(u.created_at).toISOString(),
        patientId: patRes.rows[0].id,
      };
    });
  }

  async updatePatientProfile(
    userId: string,
    updates: { fullName?: string; phone?: string; dateOfBirth?: string }
  ): Promise<PatientWithUser | null> {
    return this.withTx(async (client) => {
      if (updates.fullName !== undefined) {
        await client.query(`UPDATE users SET full_name = $1 WHERE id = $2 AND role = 'patient'`, [
          updates.fullName.trim(),
          userId,
        ]);
      }
      if (updates.phone !== undefined || updates.dateOfBirth !== undefined) {
        const cur = await client.query(`SELECT phone, date_of_birth FROM patients WHERE user_id = $1`, [userId]);
        if (!cur.rows[0]) return null;
        await client.query(
          `UPDATE patients SET phone = $1, date_of_birth = $2 WHERE user_id = $3`,
          [
            updates.phone !== undefined ? updates.phone.trim() : cur.rows[0].phone,
            updates.dateOfBirth !== undefined ? updates.dateOfBirth : cur.rows[0].date_of_birth,
            userId,
          ]
        );
      }
      const res = await client.query(
        `SELECT p.id, p.user_id, p.phone, p.date_of_birth, u.full_name, u.email, u.is_active, u.created_at
         FROM patients p JOIN users u ON u.id = p.user_id WHERE p.user_id = $1`,
        [userId]
      );
      if (!res.rows[0]) return null;
      const r = res.rows[0];
      return {
        id: r.id,
        userId: r.user_id,
        phone: r.phone,
        dateOfBirth: String(r.date_of_birth).slice(0, 10),
        fullName: r.full_name,
        email: r.email,
        isActive: r.is_active,
        createdAt: new Date(r.created_at).toISOString(),
      };
    });
  }

  async getPatientByUserId(userId: string): Promise<PatientWithUser | null> {
    const { rows } = await this.pool.query(
      `SELECT p.id, p.user_id, p.phone, p.date_of_birth, u.full_name, u.email, u.is_active, u.created_at
       FROM patients p JOIN users u ON u.id = p.user_id WHERE p.user_id = $1 LIMIT 1`,
      [userId]
    );
    if (!rows[0]) return null;
    const r = rows[0];
    return {
      id: r.id,
      userId: r.user_id,
      phone: r.phone,
      dateOfBirth: String(r.date_of_birth).slice(0, 10),
      fullName: r.full_name,
      email: r.email,
      isActive: r.is_active,
      createdAt: new Date(r.created_at).toISOString(),
    };
  }

  async getPatientById(patientId: string): Promise<PatientWithUser | null> {
    const { rows } = await this.pool.query(
      `SELECT p.id, p.user_id, p.phone, p.date_of_birth, u.full_name, u.email, u.is_active, u.created_at
       FROM patients p JOIN users u ON u.id = p.user_id WHERE p.id = $1 LIMIT 1`,
      [patientId]
    );
    if (!rows[0]) return null;
    const r = rows[0];
    return {
      id: r.id,
      userId: r.user_id,
      phone: r.phone,
      dateOfBirth: String(r.date_of_birth).slice(0, 10),
      fullName: r.full_name,
      email: r.email,
      isActive: r.is_active,
      createdAt: new Date(r.created_at).toISOString(),
    };
  }

  async listDoctors(options?: {
    specialization?: string;
    query?: string;
    includeInactive?: boolean;
  }): Promise<DoctorWithUser[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (!options?.includeInactive) {
      conditions.push(`d.is_active = TRUE`);
    }
    if (options?.specialization && options.specialization.toLowerCase() !== 'all') {
      params.push(`%${options.specialization.trim()}%`);
      conditions.push(`d.specialization ILIKE $${params.length}`);
    }
    if (options?.query?.trim()) {
      params.push(`%${options.query.trim()}%`);
      conditions.push(
        `(u.full_name ILIKE $${params.length} OR d.specialization ILIKE $${params.length} OR d.qualification ILIKE $${params.length})`
      );
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const { rows } = await this.pool.query(
      `SELECT d.*, u.full_name, u.email,
              COUNT(s.id) FILTER (WHERE s.status = 'available')::int AS available_slots_count
       FROM doctors d
       JOIN users u ON u.id = d.user_id
       LEFT JOIN doctor_slots s ON s.doctor_id = d.id
       ${where}
       GROUP BY d.id, u.full_name, u.email
       ORDER BY u.full_name ASC`,
      params
    );

    return rows.map((r) => ({
      id: r.id,
      userId: r.user_id,
      specialization: r.specialization,
      qualification: r.qualification,
      experience: r.experience,
      consultationDuration: r.consultation_duration,
      isActive: r.is_active,
      bio: r.bio,
      avatarUrl: r.avatar_url,
      fullName: r.full_name,
      email: r.email,
      availableSlotsCount: r.available_slots_count,
    }));
  }

  async getDoctorById(doctorId: string): Promise<DoctorWithUser | null> {
    const { rows } = await this.pool.query(
      `SELECT d.*, u.full_name, u.email,
              COUNT(s.id) FILTER (WHERE s.status = 'available')::int AS available_slots_count
       FROM doctors d
       JOIN users u ON u.id = d.user_id
       LEFT JOIN doctor_slots s ON s.doctor_id = d.id
       WHERE d.id = $1
       GROUP BY d.id, u.full_name, u.email
       LIMIT 1`,
      [doctorId]
    );
    if (!rows[0]) return null;
    const r = rows[0];
    return {
      id: r.id,
      userId: r.user_id,
      specialization: r.specialization,
      qualification: r.qualification,
      experience: r.experience,
      consultationDuration: r.consultation_duration,
      isActive: r.is_active,
      bio: r.bio,
      avatarUrl: r.avatar_url,
      fullName: r.full_name,
      email: r.email,
      availableSlotsCount: r.available_slots_count,
    };
  }

  async getDoctorByUserId(userId: string): Promise<DoctorWithUser | null> {
    const { rows } = await this.pool.query(`SELECT id FROM doctors WHERE user_id = $1 LIMIT 1`, [userId]);
    if (!rows[0]) return null;
    return this.getDoctorById(rows[0].id);
  }

  async createDoctor(input: CreateDoctorInput): Promise<DoctorWithUser> {
    const doctorId = await this.withTx(async (client) => {
      const existing = await client.query('SELECT id FROM users WHERE LOWER(email) = LOWER($1)', [
        input.email.trim(),
      ]);
      if (existing.rows.length > 0) {
        throw new ConflictError('A user with this email already exists');
      }
      const userRes = await client.query(
        `INSERT INTO users (full_name, email, password_hash, role)
         VALUES ($1, $2, $3, 'doctor')
         RETURNING id`,
        [input.fullName.trim(), input.email.trim().toLowerCase(), input.passwordHash]
      );
      const docRes = await client.query(
        `INSERT INTO doctors (user_id, specialization, qualification, experience, consultation_duration, bio, avatar_url)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING id`,
        [
          userRes.rows[0].id,
          input.specialization.trim(),
          input.qualification.trim(),
          input.experience,
          input.consultationDuration,
          input.bio.trim(),
          input.avatarUrl || '',
        ]
      );
      return docRes.rows[0].id as string;
    });
    const created = await this.getDoctorById(doctorId);
    if (!created) throw new AppError('Failed to create doctor', 500, 'INTERNAL_ERROR');
    return created;
  }

  async updateDoctor(
    doctorId: string,
    updates: Partial<{
      fullName: string;
      specialization: string;
      qualification: string;
      experience: number;
      consultationDuration: number;
      isActive: boolean;
      bio: string;
    }>
  ): Promise<DoctorWithUser | null> {
    await this.withTx(async (client) => {
      const cur = await client.query(`SELECT * FROM doctors WHERE id = $1`, [doctorId]);
      if (!cur.rows[0]) return;
      const d = cur.rows[0];
      if (updates.fullName !== undefined) {
        await client.query(`UPDATE users SET full_name = $1 WHERE id = $2`, [
          updates.fullName.trim(),
          d.user_id,
        ]);
      }
      if (updates.isActive !== undefined) {
        await client.query(`UPDATE users SET is_active = $1 WHERE id = $2`, [updates.isActive, d.user_id]);
      }
      await client.query(
        `UPDATE doctors
         SET specialization = $1, qualification = $2, experience = $3,
             consultation_duration = $4, is_active = $5, bio = $6
         WHERE id = $7`,
        [
          updates.specialization !== undefined ? updates.specialization.trim() : d.specialization,
          updates.qualification !== undefined ? updates.qualification.trim() : d.qualification,
          updates.experience !== undefined ? updates.experience : d.experience,
          updates.consultationDuration !== undefined ? updates.consultationDuration : d.consultation_duration,
          updates.isActive !== undefined ? updates.isActive : d.is_active,
          updates.bio !== undefined ? updates.bio.trim() : d.bio,
          doctorId,
        ]
      );
    });
    return this.getDoctorById(doctorId);
  }

  async listDoctorSlots(
    doctorId: string,
    options?: { onlyAvailable?: boolean; date?: string }
  ): Promise<DoctorSlotRecord[]> {
    const params: unknown[] = [doctorId];
    const extra = options?.onlyAvailable ? `AND status = 'available'` : '';
    const { rows } = await this.pool.query(
      `SELECT id, doctor_id, start_time, end_time, status
       FROM doctor_slots
       WHERE doctor_id = $1 ${extra}
       ORDER BY start_time ASC`,
      params
    );
    return rows
      .map((r) => ({
        id: r.id,
        doctorId: r.doctor_id,
        startTime: new Date(r.start_time).toISOString(),
        endTime: new Date(r.end_time).toISOString(),
        status: r.status as SlotStatus,
      }))
      .filter((s) => (!options?.date ? true : toClinicDateKey(s.startTime) === options.date));
  }

  async createDoctorSlot(doctorId: string, startTime: string, endTime: string): Promise<DoctorSlotRecord> {
    const startMs = new Date(startTime).getTime();
    const endMs = new Date(endTime).getTime();
    if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
      throw new AppError('Slot end time must be after start time', 400, 'INVALID_SLOT');
    }

    return this.withTx(async (client) => {
      const doc = await client.query(`SELECT id FROM doctors WHERE id = $1`, [doctorId]);
      if (!doc.rows[0]) throw new NotFoundError('Doctor not found');

      const overlap = await client.query(
        `SELECT id FROM doctor_slots
         WHERE doctor_id = $1 AND start_time < $3 AND end_time > $2
         LIMIT 1`,
        [doctorId, new Date(startMs).toISOString(), new Date(endMs).toISOString()]
      );
      if (overlap.rows.length > 0) {
        throw new ConflictError('Slot overlaps with an existing time slot for this doctor');
      }

      const res = await client.query(
        `INSERT INTO doctor_slots (doctor_id, start_time, end_time, status)
         VALUES ($1, $2, $3, 'available')
         RETURNING id, doctor_id, start_time, end_time, status`,
        [doctorId, new Date(startMs).toISOString(), new Date(endMs).toISOString()]
      );
      const r = res.rows[0];
      return {
        id: r.id,
        doctorId: r.doctor_id,
        startTime: new Date(r.start_time).toISOString(),
        endTime: new Date(r.end_time).toISOString(),
        status: r.status,
      };
    });
  }

  async updateSlotStatus(
    slotId: string,
    doctorId: string,
    status: SlotStatus
  ): Promise<DoctorSlotRecord | null> {
    return this.withTx(async (client) => {
      const res = await client.query(
        `SELECT id, doctor_id, start_time, end_time, status FROM doctor_slots WHERE id = $1 AND doctor_id = $2 FOR UPDATE`,
        [slotId, doctorId]
      );
      if (!res.rows[0]) return null;
      if (res.rows[0].status === 'booked' && status !== 'booked') {
        const active = await client.query(
          `SELECT id FROM appointments WHERE slot_id = $1 AND status IN ('confirmed', 'rescheduled') LIMIT 1`,
          [slotId]
        );
        if (active.rows.length > 0) {
          throw new ConflictError('Cannot modify a slot with an active booked appointment');
        }
      }
      const updated = await client.query(
        `UPDATE doctor_slots SET status = $1 WHERE id = $2 RETURNING id, doctor_id, start_time, end_time, status`,
        [status, slotId]
      );
      const r = updated.rows[0];
      return {
        id: r.id,
        doctorId: r.doctor_id,
        startTime: new Date(r.start_time).toISOString(),
        endTime: new Date(r.end_time).toISOString(),
        status: r.status,
      };
    });
  }

  async bookAppointment(patientId: string, doctorId: string, slotId: string): Promise<AppointmentDetail> {
    const appointmentId = await this.withTx(async (client) => {
      const pat = await client.query(`SELECT id FROM patients WHERE id = $1`, [patientId]);
      if (!pat.rows[0]) throw new NotFoundError('Patient profile not found');

      const doc = await client.query(`SELECT id FROM doctors WHERE id = $1 AND is_active = TRUE`, [doctorId]);
      if (!doc.rows[0]) throw new NotFoundError('Active doctor not found');

      const slotRes = await client.query(
        `SELECT id, start_time, end_time, status FROM doctor_slots WHERE id = $1 AND doctor_id = $2 FOR UPDATE`,
        [slotId, doctorId]
      );
      const slot = slotRes.rows[0];
      if (!slot) throw new NotFoundError('Appointment slot not found for this doctor');
      if (slot.status !== 'available') {
        throw new ConflictError('This time slot is no longer available');
      }

      const overlap = await client.query(
        `SELECT a.id FROM appointments a
         JOIN doctor_slots s ON s.id = a.slot_id
         WHERE a.doctor_id = $1
           AND a.status IN ('confirmed', 'rescheduled')
           AND s.start_time < $3 AND s.end_time > $2
         LIMIT 1`,
        [doctorId, slot.start_time, slot.end_time]
      );
      if (overlap.rows.length > 0) {
        throw new ConflictError('Doctor already has an overlapping appointment during this time');
      }

      await client.query(`UPDATE doctor_slots SET status = 'booked' WHERE id = $1`, [slotId]);
      const inserted = await client.query(
        `INSERT INTO appointments (patient_id, doctor_id, slot_id, status)
         VALUES ($1, $2, $3, 'confirmed')
         RETURNING id`,
        [patientId, doctorId, slotId]
      );
      return inserted.rows[0].id as string;
    });

    const detail = await this.getAppointmentById(appointmentId);
    if (!detail) throw new AppError('Failed to load booked appointment', 500, 'INTERNAL_ERROR');
    return detail;
  }

  async rescheduleAppointment(
    appointmentId: string,
    patientId: string,
    newSlotId: string
  ): Promise<AppointmentDetail> {
    await this.withTx(async (client) => {
      const apptRes = await client.query(
        `SELECT id, patient_id, doctor_id, slot_id, status FROM appointments WHERE id = $1 FOR UPDATE`,
        [appointmentId]
      );
      const appt = apptRes.rows[0];
      if (!appt) throw new NotFoundError('Appointment not found');
      if (appt.patient_id !== patientId) {
        throw new ForbiddenError('You can only reschedule your own appointments');
      }
      if (appt.status === 'cancelled' || appt.status === 'completed') {
        throw new ConflictError(`Cannot reschedule an appointment that is ${appt.status}`);
      }
      if (appt.slot_id === newSlotId) {
        throw new ConflictError('Selected slot is already assigned to this appointment');
      }

      const newSlotRes = await client.query(
        `SELECT id, status FROM doctor_slots WHERE id = $1 AND doctor_id = $2 FOR UPDATE`,
        [newSlotId, appt.doctor_id]
      );
      if (!newSlotRes.rows[0]) throw new NotFoundError('New time slot not found for this doctor');
      if (newSlotRes.rows[0].status !== 'available') {
        throw new ConflictError('Selected new time slot is not available');
      }

      await client.query(`UPDATE doctor_slots SET status = 'available' WHERE id = $1`, [appt.slot_id]);
      await client.query(`UPDATE doctor_slots SET status = 'booked' WHERE id = $1`, [newSlotId]);
      await client.query(`UPDATE appointments SET slot_id = $1, status = 'rescheduled' WHERE id = $2`, [
        newSlotId,
        appointmentId,
      ]);
    });

    const detail = await this.getAppointmentById(appointmentId);
    if (!detail) throw new AppError('Appointment missing after reschedule', 500, 'INTERNAL_ERROR');
    return detail;
  }

  async cancelAppointment(appointmentId: string, patientId: string): Promise<AppointmentDetail> {
    await this.withTx(async (client) => {
      const apptRes = await client.query(
        `SELECT id, patient_id, slot_id, status FROM appointments WHERE id = $1 FOR UPDATE`,
        [appointmentId]
      );
      const appt = apptRes.rows[0];
      if (!appt) throw new NotFoundError('Appointment not found');
      if (appt.patient_id !== patientId) {
        throw new ForbiddenError('You can only cancel your own appointments');
      }
      if (appt.status === 'cancelled') throw new ConflictError('Appointment is already cancelled');
      if (appt.status === 'completed') throw new ConflictError('Completed appointments cannot be cancelled');

      await client.query(`UPDATE appointments SET status = 'cancelled' WHERE id = $1`, [appointmentId]);
      await client.query(`UPDATE doctor_slots SET status = 'available' WHERE id = $1`, [appt.slot_id]);
    });

    const detail = await this.getAppointmentById(appointmentId);
    if (!detail) throw new AppError('Appointment missing after cancellation', 500, 'INTERNAL_ERROR');
    return detail;
  }

  async completeAppointment(appointmentId: string, doctorId: string): Promise<AppointmentDetail> {
    const apptRes = await this.pool.query(
      `SELECT id, doctor_id, status FROM appointments WHERE id = $1`,
      [appointmentId]
    );
    const appt = apptRes.rows[0];
    if (!appt) throw new NotFoundError('Appointment not found');
    if (appt.doctor_id !== doctorId) {
      throw new ForbiddenError('You can only update your own assigned appointments');
    }
    if (appt.status === 'cancelled') {
      throw new ConflictError('Cancelled appointments cannot be marked completed');
    }
    await this.pool.query(`UPDATE appointments SET status = 'completed' WHERE id = $1`, [appointmentId]);
    const detail = await this.getAppointmentById(appointmentId);
    if (!detail) throw new AppError('Appointment missing after completion', 500, 'INTERNAL_ERROR');
    return detail;
  }

  private readonly appointmentDetailSelect = `
    SELECT a.id, a.patient_id, a.doctor_id, a.slot_id, a.status, a.created_at,
           pu.full_name AS patient_name, pu.email AS patient_email, p.phone AS patient_phone, p.date_of_birth AS patient_dob,
           du.full_name AS doctor_name, d.specialization AS doctor_specialization,
           d.qualification AS doctor_qualification, d.avatar_url AS doctor_avatar_url,
           s.start_time, s.end_time,
           (SELECT COUNT(*) FROM symptoms sym WHERE sym.appointment_id = a.id)::int AS symptoms_count,
           (SELECT sym.escalation_status FROM symptoms sym WHERE sym.appointment_id = a.id ORDER BY sym.created_at DESC LIMIT 1) AS escalation_status,
           ps.review_status AS summary_status,
           (SELECT COUNT(*) FROM consultation_notes cn WHERE cn.appointment_id = a.id)::int AS notes_count
    FROM appointments a
    JOIN patients p ON p.id = a.patient_id
    JOIN users pu ON pu.id = p.user_id
    JOIN doctors d ON d.id = a.doctor_id
    JOIN users du ON du.id = d.user_id
    JOIN doctor_slots s ON s.id = a.slot_id
    LEFT JOIN patient_summaries ps ON ps.appointment_id = a.id
  `;

  async listPatientAppointments(patientId: string): Promise<AppointmentDetail[]> {
    const { rows } = await this.pool.query(
      `${this.appointmentDetailSelect} WHERE a.patient_id = $1 ORDER BY s.start_time ASC`,
      [patientId]
    );
    return rows.map((r) => this.mapAppointmentRow(r));
  }

  async listDoctorAppointments(doctorId: string): Promise<AppointmentDetail[]> {
    const { rows } = await this.pool.query(
      `${this.appointmentDetailSelect} WHERE a.doctor_id = $1 ORDER BY s.start_time ASC`,
      [doctorId]
    );
    return rows.map((r) => this.mapAppointmentRow(r));
  }

  async getAppointmentById(appointmentId: string): Promise<AppointmentDetail | null> {
    const { rows } = await this.pool.query(`${this.appointmentDetailSelect} WHERE a.id = $1 LIMIT 1`, [
      appointmentId,
    ]);
    return rows[0] ? this.mapAppointmentRow(rows[0]) : null;
  }

  async doctorHasPatient(doctorId: string, patientId: string): Promise<boolean> {
    const { rows } = await this.pool.query(
      `SELECT 1 FROM appointments WHERE doctor_id = $1 AND patient_id = $2 LIMIT 1`,
      [doctorId, patientId]
    );
    return rows.length > 0;
  }

  async createOrUpdateSymptom(input: CreateSymptomInput): Promise<SymptomRecord> {
    const appt = await this.pool.query(`SELECT id, patient_id FROM appointments WHERE id = $1`, [
      input.appointmentId,
    ]);
    if (!appt.rows[0]) throw new NotFoundError('Appointment not found');
    if (appt.rows[0].patient_id !== input.patientId) {
      throw new ForbiddenError('Cannot submit symptoms for another patient appointment');
    }

    const { rows } = await this.pool.query(
      `INSERT INTO symptoms (
        patient_id, appointment_id, main_symptoms, description, duration, severity,
        associated_symptoms, medical_history, medications, additional_comments,
        red_flags, escalation_status
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12)
      RETURNING *`,
      [
        input.patientId,
        input.appointmentId,
        input.mainSymptoms,
        input.description,
        input.duration,
        input.severity,
        input.associatedSymptoms,
        input.medicalHistory,
        input.medications,
        input.additionalComments,
        JSON.stringify(input.redFlags),
        input.escalationStatus,
      ]
    );
    const r = rows[0];
    return {
      id: r.id,
      patientId: r.patient_id,
      appointmentId: r.appointment_id,
      mainSymptoms: r.main_symptoms,
      description: r.description,
      duration: r.duration,
      severity: r.severity,
      associatedSymptoms: r.associated_symptoms,
      medicalHistory: r.medical_history,
      medications: r.medications,
      additionalComments: r.additional_comments,
      redFlags: Array.isArray(r.red_flags) ? r.red_flags : [],
      escalationStatus: r.escalation_status,
      createdAt: new Date(r.created_at).toISOString(),
    };
  }

  async getSymptomsByAppointment(appointmentId: string): Promise<SymptomRecord[]> {
    const { rows } = await this.pool.query(
      `SELECT * FROM symptoms WHERE appointment_id = $1 ORDER BY created_at DESC`,
      [appointmentId]
    );
    return rows.map((r) => ({
      id: r.id,
      patientId: r.patient_id,
      appointmentId: r.appointment_id,
      mainSymptoms: r.main_symptoms,
      description: r.description,
      duration: r.duration,
      severity: r.severity,
      associatedSymptoms: r.associated_symptoms,
      medicalHistory: r.medical_history,
      medications: r.medications,
      additionalComments: r.additional_comments,
      redFlags: Array.isArray(r.red_flags) ? r.red_flags : [],
      escalationStatus: r.escalation_status,
      createdAt: new Date(r.created_at).toISOString(),
    }));
  }

  async listPatientSymptoms(
    patientId: string
  ): Promise<Array<SymptomRecord & { doctorName: string; specialization: string; startTime: string }>> {
    const { rows } = await this.pool.query(
      `SELECT sym.*, du.full_name AS doctor_name, d.specialization, s.start_time
       FROM symptoms sym
       JOIN appointments a ON a.id = sym.appointment_id
       JOIN doctors d ON d.id = a.doctor_id
       JOIN users du ON du.id = d.user_id
       JOIN doctor_slots s ON s.id = a.slot_id
       WHERE sym.patient_id = $1
       ORDER BY sym.created_at DESC`,
      [patientId]
    );
    return rows.map((r) => ({
      id: r.id,
      patientId: r.patient_id,
      appointmentId: r.appointment_id,
      mainSymptoms: r.main_symptoms,
      description: r.description,
      duration: r.duration,
      severity: r.severity,
      associatedSymptoms: r.associated_symptoms,
      medicalHistory: r.medical_history,
      medications: r.medications,
      additionalComments: r.additional_comments,
      redFlags: Array.isArray(r.red_flags) ? r.red_flags : [],
      escalationStatus: r.escalation_status,
      createdAt: new Date(r.created_at).toISOString(),
      doctorName: r.doctor_name,
      specialization: r.specialization,
      startTime: new Date(r.start_time).toISOString(),
    }));
  }

  async upsertSummary(
    appointmentId: string,
    summaryContent: DoctorSummaryContent
  ): Promise<PatientSummaryRecord> {
    const { rows } = await this.pool.query(
      `INSERT INTO patient_summaries (appointment_id, summary_content, review_status, doctor_comments)
       VALUES ($1, $2::jsonb, 'awaiting_review', '')
       ON CONFLICT (appointment_id) DO UPDATE
       SET summary_content = EXCLUDED.summary_content,
           review_status = 'awaiting_review',
           reviewed_by = NULL,
           reviewed_at = NULL,
           doctor_comments = ''
       RETURNING *`,
      [appointmentId, JSON.stringify(summaryContent)]
    );
    const r = rows[0];
    return {
      id: r.id,
      appointmentId: r.appointment_id,
      summaryContent: r.summary_content,
      reviewStatus: r.review_status,
      reviewedBy: r.reviewed_by,
      reviewedAt: r.reviewed_at ? new Date(r.reviewed_at).toISOString() : null,
      doctorComments: r.doctor_comments,
      createdAt: new Date(r.created_at).toISOString(),
    };
  }

  async getSummaryByAppointment(appointmentId: string): Promise<PatientSummaryRecord | null> {
    const { rows } = await this.pool.query(
      `SELECT ps.*, du.full_name AS reviewed_by_name
       FROM patient_summaries ps
       LEFT JOIN doctors d ON d.id = ps.reviewed_by
       LEFT JOIN users du ON du.id = d.user_id
       WHERE ps.appointment_id = $1
       LIMIT 1`,
      [appointmentId]
    );
    if (!rows[0]) return null;
    const r = rows[0];
    return {
      id: r.id,
      appointmentId: r.appointment_id,
      summaryContent: r.summary_content,
      reviewStatus: r.review_status,
      reviewedBy: r.reviewed_by,
      reviewedByName: r.reviewed_by_name ?? null,
      reviewedAt: r.reviewed_at ? new Date(r.reviewed_at).toISOString() : null,
      doctorComments: r.doctor_comments,
      createdAt: new Date(r.created_at).toISOString(),
    };
  }

  async getSummaryById(summaryId: string): Promise<PatientSummaryRecord | null> {
    const { rows } = await this.pool.query(`SELECT appointment_id FROM patient_summaries WHERE id = $1`, [
      summaryId,
    ]);
    if (!rows[0]) return null;
    return this.getSummaryByAppointment(rows[0].appointment_id);
  }

  async reviewSummary(
    summaryId: string,
    doctorId: string,
    doctorComments: string
  ): Promise<PatientSummaryRecord | null> {
    const existing = await this.pool.query(
      `SELECT ps.*, a.doctor_id FROM patient_summaries ps
       JOIN appointments a ON a.id = ps.appointment_id
       WHERE ps.id = $1`,
      [summaryId]
    );
    if (!existing.rows[0]) return null;
    if (existing.rows[0].doctor_id !== doctorId) {
      throw new ForbiddenError('You can only review summaries for your assigned appointments');
    }

    const updatedContent: DoctorSummaryContent = {
      ...existing.rows[0].summary_content,
      doctorReview: {
        ...existing.rows[0].summary_content.doctorReview,
        reviewStatus: 'reviewed',
        doctorComments: doctorComments.trim() || 'Reviewed by attending doctor',
      },
    };

    await this.pool.query(
      `UPDATE patient_summaries
       SET review_status = 'reviewed',
           reviewed_by = $1,
           reviewed_at = NOW(),
           doctor_comments = $2,
           summary_content = $3::jsonb
       WHERE id = $4`,
      [doctorId, doctorComments.trim(), JSON.stringify(updatedContent), summaryId]
    );
    return this.getSummaryByAppointment(existing.rows[0].appointment_id);
  }

  async addConsultationNote(
    appointmentId: string,
    doctorId: string,
    notes: string
  ): Promise<ConsultationNoteRecord> {
    const appt = await this.pool.query(`SELECT id, doctor_id FROM appointments WHERE id = $1`, [
      appointmentId,
    ]);
    if (!appt.rows[0]) throw new NotFoundError('Appointment not found');
    if (appt.rows[0].doctor_id !== doctorId) {
      throw new ForbiddenError('You can only add consultation notes to your assigned appointments');
    }

    const { rows } = await this.pool.query(
      `INSERT INTO consultation_notes (appointment_id, doctor_id, notes)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [appointmentId, doctorId, notes.trim()]
    );
    const r = rows[0];
    return {
      id: r.id,
      appointmentId: r.appointment_id,
      doctorId: r.doctor_id,
      notes: r.notes,
      createdAt: new Date(r.created_at).toISOString(),
    };
  }

  async listConsultationNotes(appointmentId: string): Promise<ConsultationNoteRecord[]> {
    const { rows } = await this.pool.query(
      `SELECT cn.*, du.full_name AS doctor_name
       FROM consultation_notes cn
       JOIN doctors d ON d.id = cn.doctor_id
       JOIN users du ON du.id = d.user_id
       WHERE cn.appointment_id = $1
       ORDER BY cn.created_at DESC`,
      [appointmentId]
    );
    return rows.map((r) => ({
      id: r.id,
      appointmentId: r.appointment_id,
      doctorId: r.doctor_id,
      doctorName: r.doctor_name,
      notes: r.notes,
      createdAt: new Date(r.created_at).toISOString(),
    }));
  }

  async listAllPatients(query?: string): Promise<Array<PatientWithUser & { appointmentCount: number }>> {
    const params: unknown[] = [];
    let where = '';
    if (query?.trim()) {
      params.push(`%${query.trim()}%`);
      where = `WHERE u.full_name ILIKE $1 OR u.email ILIKE $1 OR p.phone ILIKE $1`;
    }
    const { rows } = await this.pool.query(
      `SELECT p.id, p.user_id, p.phone, p.date_of_birth, u.full_name, u.email, u.is_active, u.created_at,
              COUNT(a.id)::int AS appointment_count
       FROM patients p
       JOIN users u ON u.id = p.user_id
       LEFT JOIN appointments a ON a.patient_id = p.id
       ${where}
       GROUP BY p.id, u.full_name, u.email, u.is_active, u.created_at
       ORDER BY u.created_at DESC`,
      params
    );
    return rows.map((r) => ({
      id: r.id,
      userId: r.user_id,
      phone: r.phone,
      dateOfBirth: String(r.date_of_birth).slice(0, 10),
      fullName: r.full_name,
      email: r.email,
      isActive: r.is_active,
      createdAt: new Date(r.created_at).toISOString(),
      appointmentCount: r.appointment_count,
    }));
  }

  async setPatientActive(patientId: string, isActive: boolean): Promise<PatientWithUser | null> {
    const { rows } = await this.pool.query(`SELECT user_id FROM patients WHERE id = $1`, [patientId]);
    if (!rows[0]) return null;
    await this.pool.query(`UPDATE users SET is_active = $1 WHERE id = $2`, [isActive, rows[0].user_id]);
    return this.getPatientById(patientId);
  }

  async listAllAppointments(status?: AppointmentStatus): Promise<AppointmentDetail[]> {
    const params: unknown[] = [];
    const where = status ? `WHERE a.status = $1` : '';
    if (status) params.push(status);
    const { rows } = await this.pool.query(
      `${this.appointmentDetailSelect} ${where} ORDER BY s.start_time DESC`,
      params
    );
    return rows.map((r) => this.mapAppointmentRow(r));
  }

  async getClinicStats() {
    const allAppts = await this.listAllAppointments();
    const todayKey = todayClinicDateKey();
    const doctors = await this.listDoctors({ includeInactive: true });
    const patientsRes = await this.pool.query(`SELECT COUNT(*)::int AS c FROM patients`);
    const pendingRes = await this.pool.query(
      `SELECT COUNT(*)::int AS c FROM patient_summaries WHERE review_status = 'awaiting_review'`
    );
    const sevRes = await this.pool.query(
      `SELECT severity, COUNT(*)::int AS c FROM symptoms GROUP BY severity`
    );

    const specMap = new Map<string, number>();
    for (const a of allAppts) {
      specMap.set(a.doctorSpecialization, (specMap.get(a.doctorSpecialization) ?? 0) + 1);
    }

    const sevMap = new Map<string, number>([
      ['Mild', 0],
      ['Moderate', 0],
      ['Severe', 0],
    ]);
    for (const r of sevRes.rows) {
      sevMap.set(r.severity, r.c);
    }

    return {
      totalDoctors: doctors.length,
      activeDoctors: doctors.filter((d) => d.isActive).length,
      totalPatients: patientsRes.rows[0]?.c ?? 0,
      todayAppointments: allAppts.filter(
        (a) => toClinicDateKey(a.startTime) === todayKey && a.status !== 'cancelled'
      ).length,
      upcomingAppointments: allAppts.filter(
        (a) => (a.status === 'confirmed' || a.status === 'rescheduled') && new Date(a.startTime).getTime() >= Date.now() - 3600000
      ).length,
      completedAppointments: allAppts.filter((a) => a.status === 'completed').length,
      cancelledAppointments: allAppts.filter((a) => a.status === 'cancelled').length,
      pendingSummaries: pendingRes.rows[0]?.c ?? 0,
      specializationBreakdown: Array.from(specMap.entries()).map(([specialization, count]) => ({
        specialization,
        count,
      })),
      severityBreakdown: Array.from(sevMap.entries()).map(([severity, count]) => ({
        severity,
        count,
      })),
    };
  }

  async recordAuditLog(
    userId: string | null,
    action: string,
    resourceType: string,
    resourceId: string | null = null
  ): Promise<void> {
    await this.pool.query(
      `INSERT INTO audit_logs (user_id, action, resource_type, resource_id) VALUES ($1, $2, $3, $4)`,
      [userId, action, resourceType, resourceId]
    );
  }

  async listAuditLogs(limit = 50): Promise<AuditLogRecord[]> {
    const { rows } = await this.pool.query(
      `SELECT id, user_id, action, resource_type, resource_id, created_at
       FROM audit_logs ORDER BY created_at DESC LIMIT $1`,
      [limit]
    );
    return rows.map((r) => ({
      id: r.id,
      userId: r.user_id,
      action: r.action,
      resourceType: r.resource_type,
      resourceId: r.resource_id,
      createdAt: new Date(r.created_at).toISOString(),
    }));
  }

  async ping(): Promise<boolean> {
    await this.pool.query('SELECT 1');
    return true;
  }
}
