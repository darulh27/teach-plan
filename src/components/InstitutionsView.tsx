import { FormEvent, useMemo, useState } from 'react';
import { Check, Palette, Plus } from 'lucide-react';
import frogMascot from '../assets/images/mascot_frog_tutor_1797755734187.jpg';
import giraffeMascot from '../assets/images/mascot_giraffe_routine_1797755735391.jpg';
import penguinMascot from '../assets/images/mascot_penguin_study_1797755733067.jpg';
import {
  CalendarSession,
  InstitutionColorPresetId,
  InstitutionProfile,
} from '../types/schedule';
import {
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
}

const MASCOTS = [penguinMascot, giraffeMascot, frogMascot];

export function InstitutionsView({
  institutions,
  sessions,
  onUpdateInstitution,
  onAddInstitution,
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

                <div className="flex items-center justify-between border-t border-[#EDF3FA] pt-3 text-xs font-bold text-[#64748B] tabular-nums">
                  <span>{stats.ruleCount} jadwal tersimpan</span>
                  <span className="font-extrabold text-[#233044]">
                    {inst.customBgHex
                      ? 'Warna Kustom'
                      : INSTITUTION_COLOR_THEMES[inst.colorPresetId]?.label}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
