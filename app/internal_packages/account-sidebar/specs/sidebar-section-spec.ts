import {
  Account,
  AccountStore,
  Actions,
  Category,
  CategoryStore,
  Folder,
  Label,
  ThreadCountsStore,
} from 'mailspring-exports';
import SidebarSection from '../lib/sidebar-section';
import * as SidebarActions from '../lib/sidebar-actions';

const scanned = {
  syncedMinUID: 1,
  uidnext: 10,
  bodiesPresent: 0,
  bodiesWanted: 0,
  busy: false,
};

describe('SidebarSection.forUserCategories', function sidebarSectionSpec() {
  let account: Account;
  let counts: { [path: string]: number };

  const useCategories = (categories: Category[]) => {
    const withRole = (role: string) => categories.find((c) => c.role === role) || null;
    spyOn(CategoryStore, 'userCategories').andReturn(categories.filter((c) => !c.role));
    spyOn(CategoryStore, 'getCategoryByRole').andCallFake((_acct, role) => withRole(role));
    spyOn(CategoryStore, 'getInboxCategory').andReturn(withRole('inbox'));
    spyOn(CategoryStore, 'getAllMailCategory').andReturn(withRole('all'));
  };

  const build = (Klass: typeof Folder | typeof Label, path: string, data = {}) =>
    new Klass({ id: path, path, accountId: account.id, ...data } as any);

  const folder = (path: string, data = {}) =>
    build(Folder, path, { localStatus: scanned, ...data });

  // Item names, with the contents of nested items in brackets.
  const outline = (items) =>
    items.map((i) => (i.children.length ? `${i.name}[${outline(i.children)}]` : i.name)).join(',');

  const sectionOutline = () => outline(SidebarSection.forUserCategories(account).items);

  beforeEach(() => {
    AppEnv.savedState.sidebarKeysCollapsed = {};
    account = AccountStore.accounts()[0];
    counts = {};
    spyOn(ThreadCountsStore, 'totalCountForCategoryId').andCallFake((id) =>
      id in counts ? counts[id] : null
    );
  });

  it('groups folders without mail below the ones with mail', () => {
    useCategories([folder('Junk'), folder('Taxes'), folder('Travel')]);
    counts = { Junk: 0, Taxes: 3, Travel: 0 };
    expect(sectionOutline()).toBe('Taxes,Empty folders[Junk,Travel]');
  });

  it('has no group when every folder holds mail', () => {
    useCategories([folder('Taxes')]);
    counts = { Taxes: 3 };
    expect(sectionOutline()).toBe('Taxes');
  });

  it('keeps a folder in place until it has been scanned and counted', () => {
    useCategories([
      folder('Never scanned', { localStatus: undefined }),
      folder('Scanning', { localStatus: { syncedMinUID: 400 } }),
      folder('Uncounted'),
    ]);
    counts = { 'Never scanned': 0, Scanning: 0 };
    expect(sectionOutline()).toBe('Never scanned,Scanning,Uncounted');
  });

  it('decides on labels by the scan of All Mail', () => {
    const allMail = build(Folder, '[Gmail]/All Mail', {
      role: 'all',
      localStatus: { syncedMinUID: 400 },
    });
    useCategories([build(Label, 'INBOX', { role: 'inbox' }), allMail, build(Label, 'Travel')]);
    counts = { Travel: 0 };
    expect(sectionOutline()).toBe('Travel');
    allMail.localStatus = scanned;
    expect(sectionOutline()).toBe('Empty labels[Travel]');
  });

  it('keeps an empty parent of a folder with mail', () => {
    useCategories([folder('Work'), folder('Work/Alpha'), folder('Work/Beta')]);
    counts = { Work: 0, 'Work/Alpha': 2, 'Work/Beta': 0 };
    expect(sectionOutline()).toBe('Work[Alpha],Empty folders[Work/Beta]');
  });

  it('leaves out the container of the snoozed folder unless it holds mail', () => {
    useCategories([folder('Mailspring'), folder('Mailspring/Snoozed', { role: 'snoozed' })]);
    counts = { Mailspring: 0 };
    expect(sectionOutline()).toBe('');
    counts = { Mailspring: 1 };
    expect(sectionOutline()).toBe('Mailspring');
  });

  it('opens the group, rather than a mailbox, when it is clicked', () => {
    useCategories([folder('Travel')]);
    counts = { Travel: 0 };
    spyOn(Actions, 'focusMailboxPerspective');
    spyOn(SidebarActions, 'setKeyCollapsed');
    const [group] = SidebarSection.forUserCategories(account).items;
    expect(group.collapsed).toBe(true);
    group.onSelect(group);
    expect(SidebarActions.setKeyCollapsed).toHaveBeenCalledWith(group.id, false);
    expect(Actions.focusMailboxPerspective).not.toHaveBeenCalled();
  });
});
