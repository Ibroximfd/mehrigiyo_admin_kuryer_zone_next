import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const login = vi.fn();
vi.mock("@/features/auth/api", () => ({ login: (...args: unknown[]) => login(...args) }));

type StorageListener = (event: { key: string | null; storageArea: unknown }) => void;

const data = new Map<string, string>();
const localStorageStub = {
  getItem: (key: string) => data.get(key) ?? null,
  setItem: (key: string, value: string) => void data.set(key, value),
  removeItem: (key: string) => void data.delete(key),
};
const reload = vi.fn();
let listeners: StorageListener[] = [];

function loginAs(id: string) {
  login.mockResolvedValueOnce({
    access: `access-${id}`,
    refresh: `refresh-${id}`,
    accountKind: "chief",
    user: { id, name: `Xodim ${id}`, username: `u${id}`, isAdmin: false, isStaff: false, role: "chief_courier", roleFromServer: true, filialId: 1, filialName: "Qo'qon", filialRegion: null, filialRegionCode: null, filialLocation: null },
  });
}

/** Har test — yangi sahifa: modul (va uning xotira egasi) qaytadan yuklanadi. */
async function freshPage() {
  vi.resetModules();
  const [{ useAuthStore }, { readSessionOwner }] = await Promise.all([import("./auth-store"), import("@/lib/account-switch")]);
  const signIn = async (id: string) => {
    loginAs(id);
    await useAuthStore.getState().login(`u${id}`, "x");
  };
  return { useAuthStore, readSessionOwner, signIn };
}

async function otherTabChanged(key: string) {
  for (const listener of listeners) listener({ key, storageArea: localStorageStub });
  await vi.advanceTimersByTimeAsync(60);
}

beforeEach(() => {
  vi.useFakeTimers();
  data.clear();
  listeners = [];
  login.mockReset();
  reload.mockReset();
  vi.stubGlobal("localStorage", localStorageStub);
  vi.stubGlobal("window", {
    localStorage: localStorageStub,
    location: { reload },
    addEventListener: (type: string, listener: StorageListener) => {
      if (type === "storage") listeners.push(listener);
    },
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

// Har test butun modullarni qayta yuklaydi — to'liq to'plam bilan birga sukutdagi 5 soniyaga sig'maydi.
describe("akkaunt almashishi (hujjat 229)", { timeout: 30_000 }, () => {
  it("yangi sahifada kirish va o'sha xodim qayta kirishi — to'liq yuklash shart emas", async () => {
    const { useAuthStore, signIn } = await freshPage();
    await signIn("41");
    expect(useAuthStore.getState().accountSwitched).toBe(false);
    useAuthStore.getState().logout();
    await signIn("41");
    expect(useAuthStore.getState().accountSwitched).toBe(false);
  });

  it("shu oynada boshqa xodim kirdi — panel to'liq yuklanadi", async () => {
    const { useAuthStore, signIn } = await freshPage();
    await signIn("41");
    useAuthStore.getState().logout();
    await signIn("252");
    expect(useAuthStore.getState().accountSwitched).toBe(true);
  });

  it("sahifa yangilanib tiklangan sessiyadan keyin boshqa xodim — ham to'liq yuklanadi", async () => {
    const first = await freshPage();
    await first.signIn("41");

    const { useAuthStore, signIn } = await freshPage();
    useAuthStore.getState().restoreSession();
    expect(useAuthStore.getState().user?.id).toBe("41");
    useAuthStore.getState().logout();
    await signIn("252");
    expect(useAuthStore.getState().accountSwitched).toBe(true);
  });

  it("token eskirsa — o'sha xodimga qaytish; o'zi chiqsa — qaytish yo'q", async () => {
    const { useAuthStore, readSessionOwner, signIn } = await freshPage();
    await signIn("41");
    useAuthStore.getState().sessionExpired();
    expect(readSessionOwner()).toBe("41");

    await signIn("41");
    useAuthStore.getState().logout();
    expect(readSessionOwner()).toBeNull();
  });

  it("boshqa oynada token yangilandi — tegilmaydi; chiqildi — bu oyna ham chiqadi", async () => {
    const { useAuthStore, signIn } = await freshPage();
    await signIn("41");

    data.set("auth_token", "access-41-b");
    await otherTabChanged("auth_token");
    expect(useAuthStore.getState().status).toBe("authenticated");

    data.delete("auth_token");
    await otherTabChanged("auth_token");
    expect(useAuthStore.getState().status).toBe("unauthenticated");
    expect(reload).not.toHaveBeenCalled();
  });

  it("boshqa oynada boshqa xodim kirdi — bu oyna yangilanib, filtrini uning akkauntiga yozmaydi", async () => {
    const { signIn } = await freshPage();
    await signIn("41");

    data.set("auth_token", "access-252");
    data.set("operator_id", "252");
    await otherTabChanged("operator_id");
    expect(reload).toHaveBeenCalledOnce();
  });

  it("boshqa kalit (filtr, mavzu) o'zgarsa — hech narsa", async () => {
    const { signIn } = await freshPage();
    await signIn("41");
    data.delete("auth_token");
    await otherTabChanged("mehrigiyo-filters");
    expect(reload).not.toHaveBeenCalled();
  });
});
