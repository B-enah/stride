"use client";

import {
  APP_NAME,
  type SettingsResponse,
  type UnitResponse,
} from "@stride/types";
import { ChevronDown, ChevronRight, Plus } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { ApiClientError, getSettings, getUnits } from "@/lib/api-client";
import { cn } from "@/lib/utils";

type Group = {
  key: string;
  year: number;
  semester: number;
  units: UnitResponse[];
  totalTopics: number;
  completedTopics: number;
};

function groupKey(year: number, semester: number): string {
  return `${year}-${semester}`;
}

function groupLabel(year: number, semester: number): string {
  return `Year ${year}, Semester ${semester}`;
}

function errorMessage(error: unknown): string {
  if (error instanceof ApiClientError) {
    return error.message;
  }
  return "Something went wrong. Try again.";
}

function percentage(completed: number, total: number): number {
  if (total === 0) {
    return 0;
  }
  return Math.round((completed / total) * 100);
}

function ProgressBar({
  completed,
  total,
  className,
}: {
  completed: number;
  total: number;
  className?: string;
}) {
  const percent = percentage(completed, total);
  return (
    <div
      aria-valuemax={total}
      aria-valuemin={0}
      aria-valuenow={completed}
      className={cn(
        "h-2 w-full overflow-hidden rounded-full bg-muted",
        className,
      )}
      role="progressbar"
    >
      <div
        className="h-full rounded-full bg-primary transition-[width]"
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}

function buildGroups(
  units: UnitResponse[],
  settings: SettingsResponse,
): Group[] {
  const byKey = new Map<string, Group>();
  for (const unit of units) {
    const key = groupKey(unit.year, unit.semester);
    let group = byKey.get(key);
    if (!group) {
      group = {
        key,
        year: unit.year,
        semester: unit.semester,
        units: [],
        totalTopics: 0,
        completedTopics: 0,
      };
      byKey.set(key, group);
    }
    group.units.push(unit);
    group.totalTopics += unit.totalTopics;
    group.completedTopics += unit.completedTopics;
  }

  const currentKey = groupKey(settings.currentYear, settings.currentSemester);
  const current: Group = byKey.get(currentKey) ?? {
    key: currentKey,
    year: settings.currentYear,
    semester: settings.currentSemester,
    units: [],
    totalTopics: 0,
    completedTopics: 0,
  };

  const others = [...byKey.values()]
    .filter((group) => group.key !== currentKey)
    .sort((a, b) => a.year - b.year || a.semester - b.semester);

  return [current, ...others];
}

function UnitCard({ unit }: { unit: UnitResponse }) {
  const hasTopics = unit.totalTopics > 0;
  return (
    <Link
      className="block rounded-lg border border-border bg-card p-4 transition-colors hover:border-ring focus-visible:border-ring focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      href={`/units/${unit.id}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate font-medium text-sm">{unit.title}</h3>
          {unit.code ? (
            <p className="mt-0.5 text-muted-foreground text-xs">{unit.code}</p>
          ) : null}
        </div>
        {hasTopics ? (
          <span className="shrink-0 text-muted-foreground text-xs tabular-nums">
            {unit.completedTopics} of {unit.totalTopics} topics
          </span>
        ) : null}
      </div>
      {hasTopics ? (
        <ProgressBar
          className="mt-3"
          completed={unit.completedTopics}
          total={unit.totalTopics}
        />
      ) : (
        <p className="mt-3 text-muted-foreground text-xs">No topics yet</p>
      )}
    </Link>
  );
}

function GroupSection({
  group,
  expanded,
  onToggle,
  isCurrent,
}: {
  group: Group;
  expanded: boolean;
  onToggle: () => void;
  isCurrent: boolean;
}) {
  const hasTopics = group.totalTopics > 0;
  return (
    <section
      className={cn(
        "rounded-lg border bg-card/50",
        isCurrent ? "border-ring/60" : "border-border",
      )}
    >
      <button
        aria-controls={`group-${group.key}`}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-3 rounded-lg p-4 text-left outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50"
        onClick={onToggle}
        type="button"
      >
        <span className="flex min-w-0 items-center gap-2">
          {expanded ? (
            <ChevronDown aria-hidden="true" className="size-4 shrink-0" />
          ) : (
            <ChevronRight aria-hidden="true" className="size-4 shrink-0" />
          )}
          <span className="font-medium text-sm">
            {groupLabel(group.year, group.semester)}
          </span>
          {isCurrent ? (
            <span className="rounded bg-muted px-1.5 py-0.5 text-muted-foreground text-xs">
              Current
            </span>
          ) : null}
        </span>
        <span className="flex min-w-0 shrink-0 items-center gap-3">
          {hasTopics ? (
            <>
              <ProgressBar
                className="hidden w-24 sm:block"
                completed={group.completedTopics}
                total={group.totalTopics}
              />
              <span className="text-muted-foreground text-xs tabular-nums">
                {group.completedTopics} of {group.totalTopics} topics
              </span>
            </>
          ) : (
            <span className="text-muted-foreground text-xs">No topics yet</span>
          )}
        </span>
      </button>
      {expanded ? (
        <div
          className="flex flex-col gap-3 border-border border-t p-4"
          id={`group-${group.key}`}
        >
          {group.units.length === 0 ? (
            <div className="rounded-lg border border-border border-dashed p-6 text-center">
              <p className="text-muted-foreground text-sm">
                No units in this semester yet.
              </p>
              <Link
                className={cn(buttonVariants({ variant: "outline" }), "mt-3")}
                href="/units/new"
              >
                <Plus aria-hidden="true" data-icon="inline-start" />
                Add a unit
              </Link>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {group.units.map((unit) => (
                <UnitCard key={unit.id} unit={unit} />
              ))}
            </div>
          )}
        </div>
      ) : null}
    </section>
  );
}

export default function DashboardPage() {
  const [units, setUnits] = useState<UnitResponse[] | null>(null);
  const [settings, setSettings] = useState<SettingsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    setError(null);
    setUnits(null);
    setSettings(null);
    try {
      const [nextSettings, nextUnits] = await Promise.all([
        getSettings(),
        getUnits(),
      ]);
      setSettings(nextSettings);
      setUnits(nextUnits);
      setExpandedKeys(
        new Set([
          groupKey(nextSettings.currentYear, nextSettings.currentSemester),
        ]),
      );
    } catch (loadError) {
      setError(errorMessage(loadError));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function toggleGroup(key: string) {
    setExpandedKeys((current) => {
      const next = new Set(current);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  }

  const loading = units === null || settings === null;

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 p-4 sm:p-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-muted-foreground text-xs uppercase tracking-widest">
            {APP_NAME}
          </p>
          <h1 className="font-semibold text-2xl tracking-tight">Dashboard</h1>
        </div>
        <Link className={buttonVariants()} href="/units/new">
          <Plus aria-hidden="true" data-icon="inline-start" />
          Add unit
        </Link>
      </header>

      {error ? (
        <div
          className="flex flex-col items-start gap-3 rounded-lg border border-destructive/50 bg-destructive/10 p-4"
          role="alert"
        >
          <p className="text-destructive text-sm">{error}</p>
          <Button onClick={() => void load()} variant="outline">
            Try again
          </Button>
        </div>
      ) : null}

      {loading && !error ? (
        <output className="text-muted-foreground text-sm">
          Loading units...
        </output>
      ) : null}

      {!loading && !error && units && settings ? (
        <DashboardContent
          expandedKeys={expandedKeys}
          onToggle={toggleGroup}
          settings={settings}
          units={units}
        />
      ) : null}
    </main>
  );
}

function DashboardContent({
  units,
  settings,
  expandedKeys,
  onToggle,
}: {
  units: UnitResponse[];
  settings: SettingsResponse;
  expandedKeys: Set<string>;
  onToggle: (key: string) => void;
}) {
  const totalUnits = units.length;
  const totalTopics = units.reduce((sum, unit) => sum + unit.totalTopics, 0);
  const completedTopics = units.reduce(
    (sum, unit) => sum + unit.completedTopics,
    0,
  );

  if (totalUnits === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-lg border border-border border-dashed p-10 text-center">
        <h2 className="font-medium">No units yet</h2>
        <p className="max-w-sm text-muted-foreground text-sm">
          Add your first unit to start tracking your topics and progress.
        </p>
        <Link className={buttonVariants()} href="/units/new">
          <Plus aria-hidden="true" data-icon="inline-start" />
          Add your first unit
        </Link>
      </div>
    );
  }

  const currentKey = groupKey(settings.currentYear, settings.currentSemester);
  const groups = buildGroups(units, settings);

  return (
    <>
      <dl className="grid grid-cols-3 gap-3 rounded-lg border border-border bg-card p-4">
        <div>
          <dt className="text-muted-foreground text-xs">Units</dt>
          <dd className="font-semibold text-xl tabular-nums">{totalUnits}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-xs">Topics</dt>
          <dd className="font-semibold text-xl tabular-nums">{totalTopics}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-xs">Completed</dt>
          <dd className="font-semibold text-xl tabular-nums">
            {completedTopics}
          </dd>
        </div>
      </dl>

      <div className="flex flex-col gap-4">
        {groups.map((group) => (
          <GroupSection
            expanded={expandedKeys.has(group.key)}
            group={group}
            isCurrent={group.key === currentKey}
            key={group.key}
            onToggle={() => onToggle(group.key)}
          />
        ))}
      </div>
    </>
  );
}
