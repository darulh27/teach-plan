import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Palette,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import frogMascot from '../assets/images/mascot_frog_tutor_1797755734187.jpg';
import giraffeMascot from '../assets/images/mascot_giraffe_routine_1797755735391.jpg';
import penguinMascot from '../assets/images/mascot_penguin_study_1797755733067.jpg';
import {
  CalendarSession,
  InstitutionColorPresetId,
  InstitutionProfile,
} from '../types/schedule';
import {
  DeleteInstitutionStrategy,
  INSTITUTION_COLOR_THEMES,
  INSTITUTION_PRESET_ORDER,
  expandSessionsInRange,
  formatRupiah,
  getMonthBounds,
  normalizeInstitutionKey,
  resolveInstitutionColors,
  toLocalDateString,
} from '../utils/scheduleLogic';

interface InstitutionsViewProps {
  institutions: InstitutionProfile[];
  sessions: CalendarSession[];
  onUpdateInstitution: (updated: InstitutionProfile) => void;
  onAddInstitution: (profile: InstitutionProfile) => void;
  onEditInstitution: (
    originalKey: string,
    updated: InstitutionProfile,
  ) => { ok: boolean; error?: string };
  onDeleteInstitution: (
    targetKey: string,
    strategy: DeleteInstitutionStrategy,
  ) => { ok: boolean; error?: string; affectedCount?: number; targetName?: string };
}

const MASCOTS = [penguinMascot, giraffeMascot, frogMascot];
const NEW_INST_OPTION = '__new__';

export function InstitutionsView({
  institutions,
  sessions,
  onUpdateInstitution,
  onAddInstitution,
  onEditInstitution,
  onDeleteInstitution,
}: InstitutionsViewProps) {
  const todayParts = useMemo(() => {
    const [y, m] = toLocalDateString().split('-').map(Number);
    return { year: y, month: m };
  }, []);

  const [newName, setNewName] = useState('');
  const [newPreset, setNewPreset] = useState<InstitutionColorPresetId>('palette-light-blue');
  const [newNotes, setNewNotes] = useState('');
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [customBgHex, setCustomBgHex] = useState('#E6F5FF');
  const [customTextHex, setCustomTextHex] = useState('#0F5C96');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  // Edit Institution Modal State
  const [editModalInst, setEditModalInst] = useState<InstitutionProfile | null>(null);
  const [editModalThumb, setEditModalThumb] = useState<string>(penguinMascot);
  const [editName, setEditName] = useState('');
  const [editPresetId, setEditPresetId] = useState<InstitutionColorPresetId>('palette-light-blue');
  const [editUseCustom, setEditUseCustom] = useState(false);
  const [editCustomBg, setEditCustomBg] = useState('#E6F5FF');
  const [editCustomText, setEditCustomText] = useState('#0F5C96');
  const [editNotes, setEditNotes] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  // Delete Institution Modal State
  const [deleteModalInst, setDeleteModalInst] = useState<InstitutionProfile | null>(null);
  const [deleteMode, setDeleteMode] = useState<'reassign' | 'delete-all'>('reassign');
  const [reassignSelection, setReassignSelection] = useState<string>('');
  const [reassignNewName, setReassignNewName] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    if (!editModalInst && !deleteModalInst) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (editModalInst) {
          setEditModalInst(null);
          setEditError(null);
        } else if (deleteModalInst) {
          setDeleteModalInst(null);
          setDeleteError(null);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [editModalInst, deleteModalInst]);

  const monthOccurrences = useMemo(() => {
    const { startDate, endDate } = getMonthBounds(todayParts.year, todayParts.month);
    return expandSessionsInRange(sessions, startDate, endDate, {
      includeInactiveOrCancelled: false,
    });
  }, [sessions, todayParts]);

  const metricsByInstitution = useMemo(() => {
    const map = new Map<
      string,
      { ruleCount: number; monthSessions: number; monthIncome: number }
    >();
    for (const s of sessions) {
      const key = normalizeInstitutionKey(s.institutionName);
      const curr = map.get(key) ?? { ruleCount: 0, monthSessions: 0, monthIncome: 0 };
      curr.ruleCount += 1;
      map.set(key, curr);
    }
    for (const occ of monthOccurrences) {
      const key = normalizeInstitutionKey(occ.institutionName);
      const curr = map.get(key) ?? { ruleCount: 0, monthSessions: 0, monthIncome: 0 };
      curr.monthSessions += 1;
      curr.monthIncome += occ.price ?? 0;
      map.set(key, curr);
    }
    return map;
  }, [sessions, monthOccurrences]);

  const handleCreateInstitution = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    const key = normalizeInstitutionKey(trimmed);
    if (institutions.some((i) => i.key === key)) {
      return;
    }
    onAddInstitution({
      key,
      name: trimmed,
      colorPresetId: newPreset,
      notes: newNotes.trim() || undefined,
    });
    setNewName('');
    setNewNotes('');
  };

  const openEditModal = (inst: InstitutionProfile, thumb: string) => {
    const colors = resolveInstitutionColors(inst.name, institutions);
    setEditModalInst(inst);
    setEditModalThumb(thumb);
    setEditName(inst.name);
    setEditPresetId(inst.colorPresetId);
    setEditUseCustom(Boolean(inst.customBgHex && inst.customTextHex));
    setEditCustomBg(inst.customBgHex ?? colors.bgHex);
    setEditCustomText(inst.customTextHex ?? colors.textHex);
    setEditNotes(inst.notes ?? '');
    setEditError(null);
  };

  const closeEditModal = () => {
    setEditModalInst(null);
    setEditError(null);
  };

  const handleSubmitEditModal = (e: FormEvent) => {
    e.preventDefault();
    if (!editModalInst) return;
    const trimmed = editName.trim();
    if (!trimmed) {
      setEditError('Nama lembaga wajib diisi.');
      return;
    }
    const result = onEditInstitution(editModalInst.key, {
      ...editModalInst,
      key: normalizeInstitutionKey(trimmed),
      name: trimmed,
      colorPresetId: editPresetId,
      customBgHex: editUseCustom ? editCustomBg : undefined,
      customTextHex: editUseCustom ? editCustomText : undefined,
      notes: editNotes.trim() || undefined,
    });
    if (!result.ok) {
      setEditError(result.error ?? 'Gagal menyimpan perubahan lembaga.');
      return;
    }
    if (editingKey === editModalInst.key) {
      setEditingKey(null);
    }
    setStatusNotice(`Perubahan lembaga "${trimmed}" berhasil disimpan.`);
    closeEditModal();
  };

  const openDeleteModal = (inst: InstitutionProfile) => {
    const others = institutions.filter((p) => p.key !== inst.key);
    setDeleteModalInst(inst);
    setDeleteMode('reassign');
    setReassignSelection(others.length > 0 ? others[0].name : NEW_INST_OPTION);
    setReassignNewName('');
    setDeleteError(null);
  };

  const closeDeleteModal = () => {
    setDeleteModalInst(null);
    setDeleteError(null);
  };

  const handleConfirmDeleteModal = () => {
    if (!deleteModalInst) return;
    const stats = metricsByInstitution.get(deleteModalInst.key);
    const ruleCount = stats?.ruleCount ?? 0;

    let strategy: DeleteInstitutionStrategy;
    if (ruleCount === 0) {
      strategy = { mode: 'empty' };
    } else if (deleteMode === 'delete-all') {
      strategy = { mode: 'delete-all' };
    } else {
      const targetName =
        reassignSelection === NEW_INST_OPTION ? reassignNewName.trim() : reassignSelection.trim();
      if (!targetName) {
        setDeleteError('Pilih atau tulis nama lembaga tujuan.');
        return;
      }
      strategy = { mode: 'reassign', targetName };
    }

    const result = onDeleteInstitution(deleteModalInst.key, strategy);
    if (!result.ok) {
      setDeleteError(result.error ?? 'Gagal menghapus lembaga.');
      return;
    }

    if (editingKey === deleteModalInst.key) {
      setEditingKey(null);
    }

    if (ruleCount === 0) {
      setStatusNotice(`Lembaga "${deleteModalInst.name}" berhasil dihapus.`);
    } else if (deleteMode === 'reassign') {
      setStatusNotice(
        `Lembaga "${deleteModalInst.name}" dihapus dan ${result.affectedCount ?? ruleCount} jadwal dipindahkan ke "${result.targetName}".`,
      );
    } else {
      setStatusNotice(
        `Lembaga "${deleteModalInst.name}" beserta ${result.affectedCount ?? ruleCount} jadwal terkait telah dihapus.`,
      );
    }
    closeDeleteModal();
  };

  const editPreviewColors = useMemo(() => {
    if (editUseCustom) {
      return {
        bgHex: editCustomBg,
        textHex: editCustomText,
        borderHex: `${editCustomText}40`,
      };
    }
    const theme =
      INSTITUTION_COLOR_THEMES[editPresetId] ?? INSTITUTION_COLOR_THEMES['other-sessions'];
    return {
      bgHex: theme.bgHex,
      textHex: theme.textHex,
      borderHex: theme.borderHex,
    };
  }, [editUseCustom, editCustomBg, editCustomText, editPresetId]);

  const editModalStats = editModalInst
    ? (metricsByInstitution.get(editModalInst.key) ?? {
        ruleCount: 0,
        monthSessions: 0,
        monthIncome: 0,
      })
    : null;

  const deleteModalStats = deleteModalInst
    ? (metricsByInstitution.get(deleteModalInst.key) ?? {
        ruleCount: 0,
        monthSessions: 0,
        monthIncome: 0,
      })
    : null;

  const otherInstitutionsForDelete = useMemo(() => {
    if (!deleteModalInst) return [];
    return institutions.filter((p) => p.key !== deleteModalInst.key);
  }, [institutions, deleteModalInst]);

  return (
    <div className="space-y-6">
      <div>
        <span className="text-sm font-extrabold text-[#229EF2]">
          Direktori mitra &amp; palet warna
        </span>
        <h1 className="mt-0.5 font-display text-3xl font-semibold tracking-tight text-[#233044] sm:text-4xl text-balance">
          Lembaga &amp; Tema Warna
        </h1>
        <p className="mt-1 text-sm font-semibold text-[#64748B]">
          Sesuaikan warna kartu yang ceria dan kontras untuk setiap lembaga bimbingan belajar
          atau les privat.
        </p>
      </div>

      {statusNotice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-2xl border border-[#B5E5C8] bg-[#EFFCF4] px-4 py-3 text-sm font-bold text-[#146C43]"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#1F9254]" aria-hidden="true" />
            <span>{statusNotice}</span>
          </div>
          <button
            type="button"
            aria-label="Tutup pemberitahuan"
            onClick={() => setStatusNotice(null)}
            className="rounded-full p-1 text-[#146C43]/75 transition-colors hover:bg-[#DCF7E6] hover:text-[#146C43]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Add Institution Form */}
      <form onSubmit={handleCreateInstitution} className="om-card rounded-3xl p-5 sm:p-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-12 sm:items-end">
          <div className="sm:col-span-4">
            <label htmlFor="inst-new-name" className="block text-xs font-extrabold text-[#233044]">
              Tambah Lembaga Mitra
            </label>
            <input
              id="inst-new-name"
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="cth. Bintang Pelajar atau Les Privat"
              className="mt-1.5 w-full rounded-2xl border border-[#DCE8F5] bg-[#F8FBFF] px-4 py-2.5 text-sm font-semibold text-[#233044] placeholder:text-[#94A3B8] focus:border-[#229EF2] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="sm:col-span-3">
            <label
              htmlFor="inst-new-preset"
              className="block text-xs font-extrabold text-[#233044]"
            >
              Palet Warna
            </label>
            <select
              id="inst-new-preset"
              value={newPreset}
              onChange={(e) => setNewPreset(e.target.value as InstitutionColorPresetId)}
              className="mt-1.5 w-full rounded-2xl border border-[#DCE8F5] bg-[#F8FBFF] px-3.5 py-2.5 text-sm font-semibold text-[#233044] focus:border-[#229EF2] focus:bg-white focus:outline-none"
            >
              {INSTITUTION_PRESET_ORDER.map((presetId) => (
                <option key={presetId} value={presetId}>
                  {INSTITUTION_COLOR_THEMES[presetId].label}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-3">
            <label
              htmlFor="inst-new-notes"
              className="block text-xs font-extrabold text-[#233044]"
            >
              Catatan (opsional)
            </label>
            <input
              id="inst-new-notes"
              type="text"
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              placeholder="Cabang, kontak, atau catatan tarif"
              className="mt-1.5 w-full rounded-2xl border border-[#DCE8F5] bg-[#F8FBFF] px-4 py-2.5 text-sm font-semibold text-[#233044] placeholder:text-[#94A3B8] focus:border-[#229EF2] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={!newName.trim()}
              className="om-btn-primary inline-flex w-full items-center justify-center gap-1.5 rounded-full px-4 py-2.5 text-sm font-extrabold text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus className="h-4 w-4 stroke-[2.75]" aria-hidden="true" />
              <span>Tambah</span>
            </button>
          </div>
        </div>
      </form>

      {/* Institutions Grid */}
      {institutions.length === 0 ? (
        <section className="om-card rounded-3xl px-6 py-14 text-center">
          <img
            src={giraffeMascot}
            alt="Belum ada lembaga"
            referrerPolicy="no-referrer"
            className="mx-auto h-24 w-24 rounded-3xl object-cover shadow-sm"
          />
          <p className="mt-4 font-display text-2xl font-semibold text-[#233044]">
            Belum Ada Lembaga
          </p>
          <p className="mt-1 text-sm font-semibold text-[#64748B]">
            Lembaga akan muncul otomatis saat Anda menambahkan sesi, atau tambahkan di atas.
          </p>
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {institutions.map((inst, index) => {
            const colors = resolveInstitutionColors(inst.name, institutions);
            const stats = metricsByInstitution.get(inst.key) ?? {
              ruleCount: 0,
              monthSessions: 0,
              monthIncome: 0,
            };
            const isCustomizing = editingKey === inst.key;
            const thumb = MASCOTS[index % MASCOTS.length];

            return (
              <article
                key={inst.key}
                data-testid={`institution-card-${inst.key}`}
                className="om-card flex flex-col justify-between rounded-3xl p-5 space-y-4"
              >
                <div className="space-y-4">
                  {/* Friendly Course-Style Header */}
                  <div
                    style={{
                      backgroundColor: colors.bgHex,
                      color: colors.textHex,
                      borderColor: colors.borderHex,
                    }}
                    className="flex items-center justify-between gap-3 rounded-2xl border p-3.5"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={thumb}
                        alt=""
                        aria-hidden="true"
                        referrerPolicy="no-referrer"
                        className="h-12 w-12 shrink-0 rounded-2xl object-cover shadow-xs"
                      />
                      <div className="min-w-0">
                        <p className="truncate font-display text-lg font-semibold leading-tight">
                          {inst.name}
                        </p>
                        <p className="text-xs font-bold tabular-nums opacity-85">
                          {stats.monthSessions} sesi bulan ini
                        </p>
                      </div>
                    </div>
                    <span className="font-display text-sm font-semibold tabular-nums text-[#E54D4A] shrink-0">
                      {formatRupiah(stats.monthIncome)}
                    </span>
                  </div>

                  {/* Swatch Selector */}
                  <div>
                    <p className="text-xs font-extrabold text-[#64748B] mb-2">Pilih Palet Warna</p>
                    <div className="flex flex-wrap items-center gap-2">
                      {INSTITUTION_PRESET_ORDER.map((presetId) => {
                        const preset = INSTITUTION_COLOR_THEMES[presetId];
                        const currentPresetTheme = INSTITUTION_COLOR_THEMES[inst.colorPresetId];
                        const isSelected =
                          !inst.customBgHex &&
                          (inst.colorPresetId === presetId ||
                            currentPresetTheme?.swatchHex.toLowerCase() ===
                              preset.swatchHex.toLowerCase());
                        const useDarkCheck =
                          presetId === 'palette-yellow' || presetId === 'palette-pink';
                        return (
                          <button
                            key={presetId}
                            type="button"
                            title={preset.label}
                            aria-label={`Ubah warna ${inst.name} ke ${preset.label}`}
                            onClick={() =>
                              onUpdateInstitution({
                                ...inst,
                                colorPresetId: presetId,
                                customBgHex: undefined,
                                customTextHex: undefined,
                              })
                            }
                            style={{
                              backgroundColor: preset.swatchHex,
                              borderColor: isSelected ? '#233044' : 'rgba(35,48,68,0.14)',
                              color: useDarkCheck ? '#233044' : '#FFFFFF',
                            }}
                            className={`flex h-9 w-9 items-center justify-center rounded-2xl border-2 transition-transform hover:scale-105 ${
                              isSelected ? 'ring-2 ring-[#229EF2]/45 scale-105' : ''
                            }`}
                          >
                            {isSelected && <Check className="h-4 w-4 stroke-[3]" aria-hidden="true" />}
                          </button>
                        );
                      })}

                      <button
                        type="button"
                        onClick={() => {
                          if (isCustomizing) {
                            setEditingKey(null);
                          } else {
                            setEditingKey(inst.key);
                            setCustomBgHex(colors.bgHex);
                            setCustomTextHex(colors.textHex);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#F2F7FC] px-3 py-2 text-xs font-extrabold text-[#233044] hover:bg-[#E6F5FF] hover:text-[#229EF2]"
                      >
                        <Palette className="h-3.5 w-3.5 text-[#229EF2]" aria-hidden="true" />
                        <span>Kustom</span>
                      </button>
                    </div>
                  </div>

                  {isCustomizing && (
                    <div className="rounded-2xl bg-[#F4F9FF] p-3.5 space-y-2.5 border border-[#DCE8F5]">
                      <div className="grid grid-cols-2 gap-3">
                        <label className="text-xs font-extrabold text-[#233044]">
                          Warna Kartu
                          <input
                            type="color"
                            value={customBgHex}
                            onChange={(e) => setCustomBgHex(e.target.value)}
                            className="mt-1 block h-9 w-full cursor-pointer rounded-xl border border-[#DCE8F5] bg-white"
                          />
                        </label>
                        <label className="text-xs font-extrabold text-[#233044]">
                          Warna Teks
                          <input
                            type="color"
                            value={customTextHex}
                            onChange={(e) => setCustomTextHex(e.target.value)}
                            className="mt-1 block h-9 w-full cursor-pointer rounded-xl border border-[#DCE8F5] bg-white"
                          />
                        </label>
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingKey(null)}
                          className="rounded-full px-3 py-1 text-xs font-bold text-[#64748B]"
                        >
                          Batal
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateInstitution({
                              ...inst,
                              customBgHex,
                              customTextHex,
                            });
                            setEditingKey(null);
                          }}
                          className="om-btn-primary rounded-full px-4 py-1.5 text-xs font-extrabold text-white"
                        >
                          Terapkan Warna
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Institution Notes */}
                  <div>
                    <label className="block text-xs font-extrabold text-[#64748B]">
                      Catatan &amp; Info Kontak
                    </label>
                    <input
                      type="text"
                      value={inst.notes ?? ''}
                      onChange={(e) =>
                        onUpdateInstitution({
                          ...inst,
                          notes: e.target.value || undefined,
                        })
                      }
                      placeholder="Tambahkan nama koordinator, cabang, atau catatan tarif..."
                      className="mt-1.5 w-full rounded-2xl border border-[#DCE8F5] bg-[#F8FBFF] px-3.5 py-2 text-xs font-semibold text-[#233044] placeholder:text-[#94A3B8] focus:border-[#229EF2] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-3 border-t border-[#EDF3FA] pt-3">
                  <div className="flex items-center justify-between text-xs font-bold text-[#64748B] tabular-nums">
                    <span>{stats.ruleCount} jadwal tersimpan</span>
                    <span className="font-extrabold text-[#233044]">
                      {inst.customBgHex
                        ? 'Warna Kustom'
                        : INSTITUTION_COLOR_THEMES[inst.colorPresetId]?.label}
                    </span>
                  </div>

                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      data-testid={`edit-institution-${inst.key}`}
                      onClick={() => openEditModal(inst, thumb)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#F2F7FC] px-3.5 py-2 text-xs font-extrabold text-[#233044] transition-colors hover:bg-[#E6F5FF] hover:text-[#229EF2]"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      data-testid={`delete-institution-${inst.key}`}
                      onClick={() => openDeleteModal(inst)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-[#F5B0BC] bg-[#FFF0F3] px-3.5 py-2 text-xs font-extrabold text-[#C9364C] transition-colors hover:bg-[#FFE3E8]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Hapus</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Edit Institution Popup Modal */}
      {editModalInst && editModalStats && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#233044]/45 p-4 backdrop-blur-[2px]"
          onClick={closeEditModal}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-institution-title"
            data-testid="edit-institution-modal"
            className="om-card max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="edit-institution-title"
                  className="font-display text-xl font-semibold text-[#233044]"
                >
                  Edit Lembaga
                </h2>
                <p className="mt-0.5 text-xs font-semibold text-[#64748B]">
                  Perbarui nama, tema warna, dan catatan lembaga ini.
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup popup edit"
                onClick={closeEditModal}
                className="rounded-full bg-[#F2F7FC] p-2 text-[#64748B] transition-colors hover:bg-[#E6F5FF] hover:text-[#233044]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmitEditModal} className="mt-4 space-y-4">
              {/* Live Mini Card Preview */}
              <div
                style={{
                  backgroundColor: editPreviewColors.bgHex,
                  color: editPreviewColors.textHex,
                  borderColor: editPreviewColors.borderHex,
                }}
                className="flex items-center justify-between gap-3 rounded-2xl border p-3.5 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={editModalThumb}
                    alt=""
                    aria-hidden="true"
                    referrerPolicy="no-referrer"
                    className="h-11 w-11 shrink-0 rounded-2xl object-cover shadow-xs"
                  />
                  <div className="min-w-0">
                    <p className="truncate font-display text-base font-semibold leading-tight">
                      {editName.trim() || 'Nama Lembaga'}
                    </p>
                    <p className="text-xs font-bold tabular-nums opacity-85">
                      {editModalStats.monthSessions} sesi bulan ini
                    </p>
                  </div>
                </div>
                <span className="font-display text-sm font-semibold tabular-nums text-[#E54D4A] shrink-0">
                  {formatRupiah(editModalStats.monthIncome)}
                </span>
              </div>

              {/* Name Input */}
              <div>
                <label
                  htmlFor="edit-inst-name"
                  className="block text-xs font-extrabold text-[#233044]"
                >
                  Nama Lembaga <span className="text-[#C9364C]">*</span>
                </label>
                <input
                  id="edit-inst-name"
                  type="text"
                  value={editName}
                  onChange={(e) => {
                    setEditName(e.target.value);
                    if (editError) setEditError(null);
                  }}
                  placeholder="cth. Bintang Pelajar"
                  autoFocus
                  className="mt-1.5 w-full rounded-2xl border border-[#DCE8F5] bg-[#F8FBFF] px-4 py-2.5 text-sm font-semibold text-[#233044] placeholder:text-[#94A3B8] focus:border-[#229EF2] focus:bg-white focus:outline-none"
                />
                {editError && (
                  <p className="mt-1.5 text-xs font-bold text-[#C9364C]">{editError}</p>
                )}
                {editModalStats.ruleCount > 0 &&
                  normalizeInstitutionKey(editName) !== editModalInst.key &&
                  editName.trim() !== '' && (
                    <p className="mt-1.5 text-xs font-semibold text-[#229EF2]">
                      {editModalStats.ruleCount} jadwal tersimpan akan otomatis mengikuti nama baru.
                    </p>
                  )}
              </div>

              {/* Color Swatches */}
              <div>
                <p className="mb-2 text-xs font-extrabold text-[#233044]">Pilih Palet Warna</p>
                <div className="flex flex-wrap items-center gap-2">
                  {INSTITUTION_PRESET_ORDER.map((presetId) => {
                    const preset = INSTITUTION_COLOR_THEMES[presetId];
                    const currentPresetTheme = INSTITUTION_COLOR_THEMES[editPresetId];
                    const isSelected =
                      !editUseCustom &&
                      (editPresetId === presetId ||
                        currentPresetTheme?.swatchHex.toLowerCase() ===
                          preset.swatchHex.toLowerCase());
                    const useDarkCheck =
                      presetId === 'palette-yellow' || presetId === 'palette-pink';
                    return (
                      <button
                        key={presetId}
                        type="button"
                        title={preset.label}
                        aria-label={`Pilih warna ${preset.label}`}
                        onClick={() => {
                          setEditPresetId(presetId);
                          setEditUseCustom(false);
                        }}
                        style={{
                          backgroundColor: preset.swatchHex,
                          borderColor: isSelected ? '#233044' : 'rgba(35,48,68,0.14)',
                          color: useDarkCheck ? '#233044' : '#FFFFFF',
                        }}
                        className={`flex h-9 w-9 items-center justify-center rounded-2xl border-2 transition-transform hover:scale-105 ${
                          isSelected ? 'ring-2 ring-[#229EF2]/45 scale-105' : ''
                        }`}
                      >
                        {isSelected && <Check className="h-4 w-4 stroke-[3]" aria-hidden="true" />}
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => {
                      if (!editUseCustom) {
                        setEditCustomBg(editPreviewColors.bgHex);
                        setEditCustomText(editPreviewColors.textHex);
                      }
                      setEditUseCustom((prev) => !prev);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-extrabold transition-colors ${
                      editUseCustom
                        ? 'bg-[#E6F5FF] text-[#229EF2] ring-1 ring-[#229EF2]/40'
                        : 'bg-[#F2F7FC] text-[#233044] hover:bg-[#E6F5FF] hover:text-[#229EF2]'
                    }`}
                  >
                    <Palette className="h-3.5 w-3.5 text-[#229EF2]" aria-hidden="true" />
                    <span>Kustom</span>
                  </button>
                </div>

                {editUseCustom && (
                  <div className="mt-3 grid grid-cols-2 gap-3 rounded-2xl border border-[#DCE8F5] bg-[#F4F9FF] p-3">
                    <label className="text-xs font-extrabold text-[#233044]">
                      Warna Kartu
                      <input
                        type="color"
                        value={editCustomBg}
                        onChange={(e) => setEditCustomBg(e.target.value)}
                        className="mt-1 block h-9 w-full cursor-pointer rounded-xl border border-[#DCE8F5] bg-white"
                      />
                    </label>
                    <label className="text-xs font-extrabold text-[#233044]">
                      Warna Teks
                      <input
                        type="color"
                        value={editCustomText}
                        onChange={(e) => setEditCustomText(e.target.value)}
                        className="mt-1 block h-9 w-full cursor-pointer rounded-xl border border-[#DCE8F5] bg-white"
                      />
                    </label>
                  </div>
                )}
              </div>

              {/* Notes Input */}
              <div>
                <label
                  htmlFor="edit-inst-notes"
                  className="block text-xs font-extrabold text-[#233044]"
                >
                  Catatan &amp; Info Kontak
                </label>
                <input
                  id="edit-inst-notes"
                  type="text"
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder="Tambahkan nama koordinator, cabang, atau catatan tarif..."
                  className="mt-1.5 w-full rounded-2xl border border-[#DCE8F5] bg-[#F8FBFF] px-4 py-2.5 text-sm font-semibold text-[#233044] placeholder:text-[#94A3B8] focus:border-[#229EF2] focus:bg-white focus:outline-none"
                />
              </div>

              {/* Modal Actions */}
              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={closeEditModal}
                  className="rounded-full bg-[#F2F7FC] px-4 py-2.5 text-xs font-extrabold text-[#64748B] transition-colors hover:bg-[#E6F5FF] hover:text-[#233044]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  data-testid="save-edit-institution"
                  className="om-btn-primary rounded-full px-5 py-2.5 text-xs font-extrabold text-white"
                >
                  Simpan Perubahan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Institution Popup Modal */}
      {deleteModalInst && deleteModalStats && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#233044]/45 p-4 backdrop-blur-[2px]"
          onClick={closeDeleteModal}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-institution-title"
            data-testid="delete-institution-modal"
            className="om-card max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FFF0F3] text-[#C9364C]">
                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <h2
                  id="delete-institution-title"
                  className="font-display text-xl font-semibold text-[#233044]"
                >
                  Hapus Lembaga?
                </h2>
                <p className="mt-1 text-sm font-semibold text-[#64748B]">
                  {deleteModalStats.ruleCount === 0 ? (
                    <>
                      Lembaga{' '}
                      <span className="font-extrabold text-[#233044]">{deleteModalInst.name}</span>{' '}
                      belum memiliki jadwal tersimpan dan akan dihapus permanen.
                    </>
                  ) : (
                    <>
                      Lembaga{' '}
                      <span className="font-extrabold text-[#233044]">{deleteModalInst.name}</span>{' '}
                      masih memiliki{' '}
                      <span className="font-extrabold text-[#C9364C]">
                        {deleteModalStats.ruleCount} jadwal tersimpan
                      </span>
                      . Pilih perlakuan untuk jadwal tersebut:
                    </>
                  )}
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup popup hapus"
                onClick={closeDeleteModal}
                className="rounded-full bg-[#F2F7FC] p-2 text-[#64748B] transition-colors hover:bg-[#E6F5FF] hover:text-[#233044]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {deleteModalStats.ruleCount > 0 && (
              <div className="mt-4 space-y-3">
                {/* Option 1: Reassign */}
                <label
                  className={`block cursor-pointer rounded-2xl border p-3.5 transition-colors ${
                    deleteMode === 'reassign'
                      ? 'border-[#229EF2] bg-[#F4F9FF]'
                      : 'border-[#DCE8F5] bg-white hover:bg-[#F8FBFF]'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <input
                      type="radio"
                      name="delete-strategy"
                      checked={deleteMode === 'reassign'}
                      onChange={() => {
                        setDeleteMode('reassign');
                        setDeleteError(null);
                      }}
                      className="mt-1 h-4 w-4 accent-[#229EF2]"
                    />
                    <div className="min-w-0 flex-1">
                      <span className="block text-sm font-extrabold text-[#233044]">
                        Pindahkan jadwal ke lembaga lain
                      </span>
                      <span className="mt-0.5 block text-xs font-semibold text-[#64748B]">
                        Seluruh jadwal tetap aman dan dipindahkan ke lembaga tujuan.
                      </span>
                    </div>
                  </div>

                  {deleteMode === 'reassign' && (
                    <div className="mt-3 space-y-2 pl-6">
                      {otherInstitutionsForDelete.length > 0 && (
                        <select
                          aria-label="Pilih lembaga tujuan"
                          value={reassignSelection}
                          onChange={(e) => {
                            setReassignSelection(e.target.value);
                            if (deleteError) setDeleteError(null);
                          }}
                          className="w-full rounded-xl border border-[#DCE8F5] bg-white px-3 py-2 text-xs font-bold text-[#233044] focus:border-[#229EF2] focus:outline-none"
                        >
                          {otherInstitutionsForDelete.map((other) => (
                            <option key={other.key} value={other.name}>
                              {other.name}
                            </option>
                          ))}
                          <option value={NEW_INST_OPTION}>Tulis nama lembaga baru...</option>
                        </select>
                      )}

                      {(otherInstitutionsForDelete.length === 0 ||
                        reassignSelection === NEW_INST_OPTION) && (
                        <input
                          type="text"
                          value={reassignNewName}
                          onChange={(e) => {
                            setReassignNewName(e.target.value);
                            if (deleteError) setDeleteError(null);
                          }}
                          placeholder="Masukkan nama lembaga baru"
                          className="w-full rounded-xl border border-[#DCE8F5] bg-white px-3 py-2 text-xs font-semibold text-[#233044] placeholder:text-[#94A3B8] focus:border-[#229EF2] focus:outline-none"
                        />
                      )}
                    </div>
                  )}
                </label>

                {/* Option 2: Delete All */}
                <label
                  className={`block cursor-pointer rounded-2xl border p-3.5 transition-colors ${
                    deleteMode === 'delete-all'
                      ? 'border-[#F5B0BC] bg-[#FFF0F3]'
                      : 'border-[#DCE8F5] bg-white hover:bg-[#FFF9FA]'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <input
                      type="radio"
                      name="delete-strategy"
                      checked={deleteMode === 'delete-all'}
                      onChange={() => {
                        setDeleteMode('delete-all');
                        setDeleteError(null);
                      }}
                      className="mt-1 h-4 w-4 accent-[#C9364C]"
                    />
                    <div className="min-w-0 flex-1">
                      <span className="block text-sm font-extrabold text-[#C9364C]">
                        Hapus lembaga beserta seluruh jadwal terkait
                      </span>
                      <span className="mt-0.5 block text-xs font-semibold text-[#A33648]">
                        Tindakan ini akan menghapus permanen {deleteModalStats.ruleCount} jadwal
                        dari kalender.
                      </span>
                    </div>
                  </div>
                </label>

                {deleteError && (
                  <p className="text-xs font-bold text-[#C9364C]">{deleteError}</p>
                )}
              </div>
            )}

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={closeDeleteModal}
                className="rounded-full bg-[#F2F7FC] px-4 py-2.5 text-xs font-extrabold text-[#64748B] transition-colors hover:bg-[#E6F5FF] hover:text-[#233044]"
              >
                Batal
              </button>
              <button
                type="button"
                data-testid="confirm-delete-institution"
                onClick={handleConfirmDeleteModal}
                className={`rounded-full px-5 py-2.5 text-xs font-extrabold text-white transition-colors ${
                  deleteModalStats.ruleCount > 0 && deleteMode === 'reassign'
                    ? 'om-btn-primary'
                    : 'bg-[#C9364C] hover:bg-[#B22D41]'
                }`}
              >
                {deleteModalStats.ruleCount === 0
                  ? 'Ya, Hapus'
                  : deleteMode === 'reassign'
                    ? 'Hapus & Pindahkan'
                    : 'Ya, Hapus Semua'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
