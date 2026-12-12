import { useEffect, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Bookmark, Plus, Trash2, X } from 'lucide-react';
import { formatINR } from '../lib/format';
import { haptic } from '../lib/haptics';
import { TAB_SPRING, TAP_SPRING } from '../lib/motion';
import type { PaymentSource, PinnedEntryType, PinnedItem } from '../types/ledger';
import { GlassSegmented } from './glass/GlassSegmented';
import { GlassSheet } from './glass/GlassSheet';
import { ItemBadgeIcon } from './ItemBadgeIcon';

interface SavedItemsDrawerProps {
  open: boolean;
  pinnedItems: PinnedItem[];
  onClose: () => void;
  onSelectPinned: (item: PinnedItem) => void;
  onAddPinned: (input: Omit<PinnedItem, 'id' | 'createdAt'>) => void;
  onDeletePinned: (id: string) => void;
}

export function SavedItemsDrawer({
  open,
  pinnedItems,
  onClose,
  onSelectPinned,
  onAddPinned,
  onDeletePinned,
}: SavedItemsDrawerProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [itemName, setItemName] = useState('');
  const [priceText, setPriceText] = useState('');
  const [source, setSource] = useState<PaymentSource>('cash');
  const [type, setType] = useState<PinnedEntryType>('spend');

  useEffect(() => {
    if (!open) {
      setShowAddForm(false);
      setItemName('');
      setPriceText('');
      setSource('cash');
      setType('spend');
    }
  }, [open]);

  const cleanName = itemName.trim();
  const parsedPrice = parseFloat(priceText);
  const hasValidPrice =
    priceText.trim().length > 0 && Number.isFinite(parsedPrice) && parsedPrice > 0;
  const canSave = cleanName.length > 0;

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    haptic('confirm');
    onAddPinned({
      item: cleanName,
      amount: hasValidPrice ? Math.round(parsedPrice * 100) / 100 : null,
      source,
      type,
    });
    setItemName('');
    setPriceText('');
    setShowAddForm(false);
  };

  return (
    <GlassSheet open={open} onClose={onClose} ariaLabel="Saved Items">
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2">
            <Bookmark aria-hidden="true" className="h-4 w-4 text-[#8E8E93]" />
            <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-[#F4F4F5]">
              Saved Items
            </h2>
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            transition={TAP_SPRING}
            onClick={() => {
              haptic('light');
              setShowAddForm((prev) => !prev);
            }}
            className="transform-gpu inline-flex items-center gap-1 rounded-full border border-white/[0.1] bg-white/[0.06] px-3 py-1.5 text-[12px] font-medium text-[#F4F4F5]/90 transition-colors hover:bg-white/[0.12] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
          >
            {showAddForm ? (
              <>
                <X aria-hidden="true" className="h-3.5 w-3.5" />
                <span>Cancel</span>
              </>
            ) : (
              <>
                <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                <span>New item</span>
              </>
            )}
          </motion.button>
        </div>

        <AnimatePresence initial={false}>
          {showAddForm && (
            <motion.form
              key="new-pinned-form"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={TAB_SPRING}
              onSubmit={handleCreate}
              className="overflow-hidden"
            >
              <div className="obsidian-surface flex flex-col gap-2.5 rounded-3xl p-3.5">
                <input
                  type="text"
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  placeholder="Item name (e.g. Garage, Chai)"
                  aria-label="Saved item name"
                  autoFocus
                  className="min-h-[44px] w-full rounded-2xl border border-white/[0.09] bg-[#09090B] px-3.5 text-[14px] text-[#F4F4F5] placeholder:text-[#8E8E93]/55 focus:border-white/25 focus:outline-none"
                />

                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min="0"
                    value={priceText}
                    onChange={(e) => setPriceText(e.target.value)}
                    placeholder="Optional price"
                    aria-label="Optional price"
                    className="min-h-[42px] w-full rounded-2xl border border-white/[0.09] bg-[#09090B] px-3.5 text-[14px] tabular-nums text-[#F4F4F5] placeholder:text-[#8E8E93]/55 focus:border-white/25 focus:outline-none"
                  />

                  <GlassSegmented<PaymentSource>
                    options={[
                      { value: 'cash', label: 'Cash' },
                      { value: 'online', label: 'Online' },
                    ]}
                    value={source}
                    onChange={(next) => {
                      haptic('light');
                      setSource(next);
                    }}
                    layoutId="pinnedSourceToggle"
                    ariaLabel="Saved item payment source"
                    size="sm"
                  />
                </div>

                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <GlassSegmented<PinnedEntryType>
                    options={[
                      { value: 'spend', label: 'Spend' },
                      { value: 'income', label: 'Income' },
                    ]}
                    value={type}
                    onChange={(next) => {
                      haptic('light');
                      setType(next);
                    }}
                    layoutId="pinnedTypeToggle"
                    ariaLabel="Saved item type"
                    size="sm"
                  />

                  <motion.button
                    type="submit"
                    whileTap={canSave ? { scale: 0.95 } : undefined}
                    transition={TAP_SPRING}
                    disabled={!canSave}
                    className={`transform-gpu min-h-[40px] shrink-0 rounded-full px-5 text-[13px] font-semibold transition-colors ${
                      canSave
                        ? 'bg-[#F4F4F5] text-[#050506] hover:bg-white'
                        : 'cursor-not-allowed bg-white/[0.06] text-[#8E8E93]/55'
                    }`}
                  >
                    Save
                  </motion.button>
                </div>
              </div>
            </motion.form>
          )}
        </AnimatePresence>

        {pinnedItems.length > 0 ? (
          <div className="obsidian-surface divide-y divide-white/[0.06] rounded-3xl px-2 py-1">
            {pinnedItems.map((pinned) => {
              const hasPrice = typeof pinned.amount === 'number' && pinned.amount > 0;
              return (
                <motion.div
                  key={pinned.id}
                  role="button"
                  tabIndex={0}
                  whileTap={{ scale: 0.98 }}
                  transition={TAP_SPRING}
                  onClick={() => onSelectPinned(pinned)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectPinned(pinned);
                    }
                  }}
                  aria-label={`${pinned.item}, ${hasPrice ? formatINR(pinned.amount!) : 'Ask price'}, ${pinned.source === 'online' ? 'Online' : 'Cash'}`}
                  className="transform-gpu group flex min-h-[54px] w-full cursor-pointer items-center justify-between gap-2 rounded-2xl px-2.5 py-2 text-left transition-colors hover:bg-white/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <ItemBadgeIcon name={pinned.item} />
                    <span className="min-w-0">
                      <span className="block truncate text-[14.5px] font-medium text-[#F4F4F5]/92">
                        {pinned.item}
                      </span>
                      <span className="mt-0.5 flex items-center gap-1.5 text-[11.5px] text-[#8E8E93]">
                        <span
                          aria-hidden="true"
                          className={`h-1.5 w-1.5 rounded-full ${
                            pinned.source === 'online' ? 'bg-[#94A3B8]' : 'bg-[#C2A878]'
                          }`}
                        />
                        <span>{pinned.source === 'online' ? 'Online' : 'Cash'}</span>
                        {pinned.type === 'income' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Income</span>
                          </>
                        )}
                      </span>
                    </span>
                  </span>

                  <span className="flex shrink-0 items-center gap-2">
                    {hasPrice ? (
                      <span className="text-[14.5px] font-medium tabular-nums text-[#F4F4F5]">
                        {pinned.type === 'income' ? `+${formatINR(pinned.amount!)}` : formatINR(pinned.amount!)}
                      </span>
                    ) : (
                      <span className="rounded-full border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-[11px] font-medium text-[#8E8E93]">
                        Ask price
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        haptic('light');
                        onDeletePinned(pinned.id);
                      }}
                      aria-label={`Delete saved item ${pinned.item}`}
                      className="flex h-7 w-7 items-center justify-center rounded-full text-[#8E8E93]/65 transition-colors hover:bg-rose-500/15 hover:text-rose-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                    >
                      <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                    </button>
                  </span>
                </motion.div>
              );
            })}
          </div>
        ) : (
          <div className="obsidian-surface rounded-3xl px-4 py-7 text-center">
            <p className="text-[13.5px] text-[#8E8E93]/80">
              No saved items yet. Pin daily spots or bills with or without a fixed price.
            </p>
          </div>
        )}
      </div>
    </GlassSheet>
  );
}
