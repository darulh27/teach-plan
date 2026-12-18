import { FormEvent, useMemo, useState } from 'react';
import { Check, Palette, Plus } from 'lucide-react';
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
import { BotanicalEmptyIllustration, BotanicalSprig } from './BotanicalMotifs';

interface InstitutionsViewProps {
  institutions: InstitutionProfile[];
  sessions: CalendarSession[];
  onUpdateInstitution: (updated: InstitutionProfile) => void;
  onAddInstitution: (profile: InstitutionProfile) => void;
}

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
  const [newPreset, setNewPreset] = useState<InstitutionColorPresetId>('institution-a');
  const [newNotes, setNewNotes] = useState('');
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [customBgHex, setCustomBgHex] = useState('#F0D9D7');
  const [customTextHex, setCustomTextHex] = useState('#923D52');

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
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <span className="font-accent text-base italic text-[#923D52]">
              Palette & partner directory
            </span>
            <BotanicalSprig className="hidden h-5 w-12 sm:block" />
          </div>
          <h1 className="mt-0.5 font-display text-3xl tracking-tight text-[#45363A] sm:text-4xl text-balance">
            Institutions & Color Themes
          </h1>
          <p className="mt-1 text-sm text-[#897A76]">
            Customize the botanical pastel card colors for each tutoring institution or private
            practice.
          </p>
        </div>
      </div>

      {/* Add Institution Form */}
      <form
        onSubmit={handleCreateInstitution}
        className="rounded-2xl border border-[#E6D9C8] bg-white p-5 shadow-2xs"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-12 sm:items-end">
          <div className="sm:col-span-4">
            <label htmlFor="inst-new-name" className="block text-xs font-bold text-[#45363A]">
              Add Partner Institution
            </label>
            <input
              id="inst-new-name"
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Bintang Pelajar or Private Tutoring"
              className="mt-1.5 w-full rounded-lg border border-[#DDD0BE] bg-[#FAF8F6] px-3.5 py-2 text-sm text-[#45363A] placeholder:text-[#897A76]/60 focus:border-[#923D52] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="sm:col-span-3">
            <label htmlFor="inst-new-preset" className="block text-xs font-bold text-[#45363A]">
              Color Palette
            </label>
            <select
              id="inst-new-preset"
              value={newPreset}
              onChange={(e) => setNewPreset(e.target.value as InstitutionColorPresetId)}
              className="mt-1.5 w-full rounded-lg border border-[#DDD0BE] bg-white px-3 py-2 text-sm text-[#45363A] focus:border-[#923D52] focus:outline-none"
            >
              {INSTITUTION_PRESET_ORDER.map((presetId) => (
                <option key={presetId} value={presetId}>
                  {INSTITUTION_COLOR_THEMES[presetId].label}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-3">
            <label htmlFor="inst-new-notes" className="block text-xs font-bold text-[#45363A]">
              Notes (optional)
            </label>
            <input
              id="inst-new-notes"
              type="text"
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              placeholder="Branch, contact, or billing note"
              className="mt-1.5 w-full rounded-lg border border-[#DDD0BE] bg-[#FAF8F6] px-3.5 py-2 text-sm text-[#45363A] placeholder:text-[#897A76]/60 focus:border-[#923D52] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={!newName.trim()}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#923D52] px-4 py-2 text-sm font-bold text-white hover:bg-[#7D3245] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add</span>
            </button>
          </div>
        </div>
      </form>

      {/* Institutions Grid */}
      {institutions.length === 0 ? (
        <section className="rounded-2xl border border-[#E6D9C8] bg-white px-6 py-14 text-center">
          <BotanicalEmptyIllustration className="mx-auto h-24 w-32" />
          <p className="mt-2 font-display text-2xl text-[#45363A]">No Institutions Yet</p>
          <p className="mt-1 text-sm text-[#897A76]">
            Institutions appear automatically when you add sessions, or you can add one above.
          </p>
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {institutions.map((inst) => {
            const colors = resolveInstitutionColors(inst.name, institutions);
            const stats = metricsByInstitution.get(inst.key) ?? {
              ruleCount: 0,
              monthSessions: 0,
              monthIncome: 0,
            };
            const isCustomizing = editingKey === inst.key;

            return (
              <article
                key={inst.key}
                data-testid={`institution-card-${inst.key}`}
                className="flex flex-col justify-between rounded-2xl border border-[#E6D9C8] bg-white p-5 shadow-2xs space-y-4"
              >
                <div className="space-y-3">
                  {/* Live Event Preview Banner */}
                  <div
                    style={{
                      backgroundColor: colors.bgHex,
                      color: colors.textHex,
                      borderColor: colors.borderHex,
                    }}
                    className="flex items-center justify-between rounded-xl border px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-display text-xl">{inst.name}</p>
                      <p className="text-xs font-semibold opacity-85 tabular-nums">
                        {stats.monthSessions} {stats.monthSessions === 1 ? 'session' : 'sessions'} this month · {formatRupiah(stats.monthIncome)}
                      </p>
                    </div>
                    <span
                      style={{ backgroundColor: colors.swatchHex }}
                      className="h-3.5 w-3.5 rounded-full shrink-0"
                      aria-hidden="true"
                    />
                  </div>

                  {/* Botanical Swatch Selector */}
                  <div>
                    <p className="text-xs font-bold text-[#897A76] mb-2">
                      Select Botanical Palette
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      {INSTITUTION_PRESET_ORDER.map((presetId) => {
                        const preset = INSTITUTION_COLOR_THEMES[presetId];
                        const isSelected =
                          !inst.customBgHex && inst.colorPresetId === presetId;
                        return (
                          <button
                            key={presetId}
                            type="button"
                            aria-label={`Set ${inst.name} color to ${preset.label}`}
                            onClick={() =>
                              onUpdateInstitution({
                                ...inst,
                                colorPresetId: presetId,
                                customBgHex: undefined,
                                customTextHex: undefined,
                              })
                            }
                            style={{
                              backgroundColor: preset.bgHex,
                              borderColor: isSelected ? preset.swatchHex : preset.borderHex,
                              color: preset.textHex,
                            }}
                            className={`flex h-8 w-8 items-center justify-center rounded-lg border-2 transition-transform hover:scale-105 ${
                              isSelected ? 'ring-2 ring-[#923D52]/30' : ''
                            }`}
                          >
                            {isSelected && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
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
                        className="inline-flex items-center gap-1 rounded-lg border border-[#DDD0BE] bg-[#FAF8F6] px-2.5 py-1.5 text-xs font-bold text-[#45363A] hover:border-[#923D52]"
                      >
                        <Palette className="h-3.5 w-3.5 text-[#923D52]" aria-hidden="true" />
                        <span>Custom</span>
                      </button>
                    </div>
                  </div>

                  {isCustomizing && (
                    <div className="rounded-xl border border-[#E6D9C8] bg-[#FAF8F6] p-3 space-y-2.5">
                      <div className="grid grid-cols-2 gap-3">
                        <label className="text-xs font-semibold text-[#45363A]">
                          Card Background
                          <input
                            type="color"
                            value={customBgHex}
                            onChange={(e) => setCustomBgHex(e.target.value)}
                            className="mt-1 block h-8 w-full cursor-pointer rounded border border-[#DDD0BE] bg-white"
                          />
                        </label>
                        <label className="text-xs font-semibold text-[#45363A]">
                          Text Accent
                          <input
                            type="color"
                            value={customTextHex}
                            onChange={(e) => setCustomTextHex(e.target.value)}
                            className="mt-1 block h-8 w-full cursor-pointer rounded border border-[#DDD0BE] bg-white"
                          />
                        </label>
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingKey(null)}
                          className="rounded-md px-2.5 py-1 text-xs font-semibold text-[#897A76]"
                        >
                          Cancel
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
                          className="rounded-md bg-[#923D52] px-3 py-1 text-xs font-bold text-white"
                        >
                          Apply Custom Color
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Institution Notes */}
                  <div>
                    <label className="block text-xs font-bold text-[#897A76]">
                      Notes & Contact Info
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
                      placeholder="Add coordinator name, branch, or fee notes..."
                      className="mt-1 w-full rounded-lg border border-[#DDD0BE] bg-[#FAF8F6] px-3 py-1.5 text-xs text-[#45363A] placeholder:text-[#897A76]/60 focus:border-[#923D52] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-[#E6D9C8] pt-3 text-xs text-[#897A76] tabular-nums">
                  <span>
                    {stats.ruleCount} {stats.ruleCount === 1 ? 'schedule rule' : 'schedule rules'}
                  </span>
                  <span>
                    {inst.customBgHex
                      ? 'Custom Hex'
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
