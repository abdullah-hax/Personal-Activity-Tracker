import { useState } from 'react';
import { useApp } from '../../app/AppContext';
import type { CategoryRecord, SectionKind, TaskRecord } from '../../domain/backup';
import { formatMonthDay, type LocalDate } from '../../domain/localDate';
import { computeRegularStats } from '../../domain/stats';

interface TaskInput {
  sectionKind: SectionKind;
  categoryId: string | null;
  existing?: TaskRecord;
}

export function HomeScreen() {
  const { app, state, act } = useApp();
  const { today, categories, tasks, activity } = state;
  const [dialog, setDialog] = useState<null | { kind: 'task'; input: TaskInput } | { kind: 'category'; sectionKind: SectionKind; existing?: CategoryRecord } | { kind: 'delete'; task: TaskRecord } | { kind: 'deleteCategory'; category: CategoryRecord }>(null);

  const activityByTask = new Map<string, LocalDate[]>();
  for (const a of activity) {
    const list = activityByTask.get(a.taskId) ?? [];
    list.push(a.activityDate);
    activityByTask.set(a.taskId, list);
  }

  const renderSection = (sectionKind: SectionKind, title: string) => {
    const sectionCategories = categories.filter((c) => c.sectionKind === sectionKind);
    const sectionTasks = tasks.filter((t) => t.sectionKind === sectionKind);
    const groups: { category: CategoryRecord | null; items: TaskRecord[] }[] = [
      ...sectionCategories.map((c) => ({ category: c, items: sectionTasks.filter((t) => t.categoryId === c.id) })),
    ];
    const uncategorised = sectionTasks.filter((t) => t.categoryId === null);
    if (uncategorised.length > 0) groups.push({ category: null, items: uncategorised });

    return (
      <section className="section" aria-label={title}>
        <header className="section-header">
          <h2>{title}</h2>
          <div className="section-actions">
            <button type="button" onClick={() => setDialog({ kind: 'category', sectionKind })}>
              Add category
            </button>
            <button type="button" onClick={() => setDialog({ kind: 'task', input: { sectionKind, categoryId: null } })}>
              Add task
            </button>
          </div>
        </header>
        {groups.length === 0 && <p className="empty">No tasks yet. Add a category or a task.</p>}
        {groups.map((g) => (
          <div key={g.category?.id ?? '__none__'} className="group">
            <div className="group-header">
              <h3>{g.category ? g.category.name : 'No Category'}</h3>
              {g.category && (
                <div className="group-actions">
                  <button type="button" onClick={() => setDialog({ kind: 'task', input: { sectionKind, categoryId: g.category!.id } })}>
                    Add task
                  </button>
                  <button type="button" onClick={() => setDialog({ kind: 'category', sectionKind, existing: g.category! })}>
                    Rename category
                  </button>
                  <button type="button" onClick={() => setDialog({ kind: 'deleteCategory', category: g.category! })}>
                    Delete category
                  </button>
                </div>
              )}
            </div>
            {g.items.length === 0 && <p className="empty">No tasks in this category.</p>}
            <ul className="task-list">
              {g.items.map((task) => {
                if (sectionKind === 'regular') {
                  const dates = activityByTask.get(task.id) ?? [];
                  const checked = dates.includes(today);
                  const stats = computeRegularStats(task, dates, today);
                  return (
                    <li key={task.id} className="task-row">
                      <label className="task-check">
                        <input
                          type="checkbox"
                          checked={checked}
                          aria-label={`Done today: ${task.name}`}
                          onChange={(e) => void act(() => app.setRegularActivity(task.id, today, e.target.checked))}
                        />
                        <span className="task-name">{task.name}</span>
                      </label>
                      <div className="task-stats">
                        <span>Total Completed Days: {stats.totalCompletedDays}</span>
                        <span>Last Done: {stats.lastDoneDate ?? 'Never'}</span>
                        <span>Days Since Last Activity: {stats.daysSinceLastActivity}</span>
                      </div>
                      <div className="task-actions">
                        <button type="button" onClick={() => setDialog({ kind: 'task', input: { sectionKind, categoryId: task.categoryId, existing: task } })}>
                          Edit
                        </button>
                        <button type="button" onClick={() => setDialog({ kind: 'delete', task })}>
                          Delete
                        </button>
                      </div>
                    </li>
                  );
                }
                const completed = task.completedOn !== null;
                return (
                  <li key={task.id} className="task-row">
                    <label className="task-check">
                      <input
                        type="checkbox"
                        checked={completed}
                        aria-label={`Complete: ${task.name}`}
                        onChange={(e) => void act(() => app.setOneTimeCompleted(task.id, e.target.checked))}
                      />
                      <span className={completed ? 'task-name strikethrough' : 'task-name'}>{task.name}</span>
                    </label>
                    <div className="task-actions">
                      <button type="button" onClick={() => setDialog({ kind: 'task', input: { sectionKind, categoryId: task.categoryId, existing: task } })}>
                        Edit
                      </button>
                      <button type="button" onClick={() => setDialog({ kind: 'delete', task })}>
                        Delete
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </section>
    );
  };

  return (
    <div className="screen">
      <header className="screen-header">
        <h1>Today</h1>
        <p className="today-label">{formatMonthDay(today)}</p>
      </header>
      {renderSection('regular', 'Regular')}
      {renderSection('one_time', 'One-time')}
      {dialog?.kind === 'task' && (
        <TaskDialog
          sectionKind={dialog.input.sectionKind}
          categories={categories}
          existing={dialog.input.existing}
          initialCategoryId={dialog.input.categoryId}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === 'category' && (
        <CategoryDialog sectionKind={dialog.sectionKind} existing={dialog.existing} onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === 'delete' && (
        <ConfirmDialog
          title="Delete task?"
          message={`Deleting "${dialog.task.name}" will also permanently delete its entire activity history. This cannot be undone.`}
          confirmLabel="Delete permanently"
          onCancel={() => setDialog(null)}
          onConfirm={async () => {
            const ok = await act(() => app.deleteTask(dialog.task.id));
            if (ok) setDialog(null);
          }}
        />
      )}
      {dialog?.kind === 'deleteCategory' && (
        (() => {
          const hasTasks = tasks.some((t) => t.categoryId === dialog.category.id);
          return (
            <ConfirmDialog
              title="Delete category?"
              message={
                hasTasks
                  ? `"${dialog.category.name}" still contains tasks. Move or delete them first.`
                  : `Delete "${dialog.category.name}"?`
              }
              confirmLabel="Delete"
              confirmDisabled={hasTasks}
              onCancel={() => setDialog(null)}
              onConfirm={async () => {
                const ok = await act(() => app.deleteCategory(dialog.category.id));
                if (ok) setDialog(null);
              }}
            />
          );
        })()
      )}
    </div>
  );
}

function TaskDialog(props: {
  sectionKind: SectionKind;
  categories: CategoryRecord[];
  existing?: TaskRecord;
  initialCategoryId: string | null;
  onClose: () => void;
}) {
  const { app, act } = useApp();
  const [name, setName] = useState(props.existing?.name ?? '');
  const [categoryId, setCategoryId] = useState<string | null>(props.existing ? props.existing.categoryId : props.initialCategoryId);
  const sectionCategories = props.categories.filter((c) => c.sectionKind === props.sectionKind);

  const save = async () => {
    let ok: boolean;
    if (props.existing) {
      ok = await act(async () => {
        if (name.trim() !== props.existing!.name) await app.renameTask(props.existing!.id, name);
        if (categoryId !== props.existing!.categoryId) await app.moveTask(props.existing!.id, categoryId);
      });
    } else {
      ok = await act(async () => {
        await app.createTask(props.sectionKind, categoryId, name);
      });
    }
    if (ok) props.onClose();
  };

  return (
    <Modal title={props.existing ? 'Edit task' : 'New task'} onClose={props.onClose}>
      <label className="field">
        <span>Task name</span>
        <input value={name} onChange={(e) => setName(e.target.value)} autoFocus />
      </label>
      <label className="field">
        <span>Category</span>
        <select value={categoryId ?? ''} onChange={(e) => setCategoryId(e.target.value === '' ? null : e.target.value)}>
          <option value="">No Category</option>
          {sectionCategories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      <div className="modal-actions">
        <button type="button" onClick={props.onClose}>
          Cancel
        </button>
        <button type="button" className="primary" onClick={() => void save()}>
          Save
        </button>
      </div>
    </Modal>
  );
}

function CategoryDialog(props: { sectionKind: SectionKind; existing?: CategoryRecord; onClose: () => void }) {
  const { app, act } = useApp();
  const [name, setName] = useState(props.existing?.name ?? '');
  const save = async () => {
    const ok = await act(async () => {
      if (props.existing) await app.renameCategory(props.existing.id, name);
      else await app.createCategory(props.sectionKind, name);
    });
    if (ok) props.onClose();
  };
  return (
    <Modal title={props.existing ? 'Rename category' : 'New category'} onClose={props.onClose}>
      <label className="field">
        <span>Category name</span>
        <input value={name} onChange={(e) => setName(e.target.value)} autoFocus />
      </label>
      <div className="modal-actions">
        <button type="button" onClick={props.onClose}>
          Cancel
        </button>
        <button type="button" className="primary" onClick={() => void save()}>
          Save
        </button>
      </div>
    </Modal>
  );
}

export function Modal({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  );
}

export function ConfirmDialog(props: {
  title: string;
  message: string;
  confirmLabel: string;
  confirmDisabled?: boolean;
  onCancel: () => void;
  onConfirm: () => Promise<void> | void;
}) {
  return (
    <Modal title={props.title} onClose={props.onCancel}>
      <p>{props.message}</p>
      <div className="modal-actions">
        <button type="button" onClick={props.onCancel}>
          Cancel
        </button>
        <button type="button" className="danger" disabled={props.confirmDisabled} onClick={() => void props.onConfirm()}>
          {props.confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
