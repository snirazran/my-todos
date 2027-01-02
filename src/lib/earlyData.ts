const EARLY_MAX_AGE_MS = 15_000;

type Early = { at: number; data: Promise<unknown> };

declare global {
  interface Window {
    __early?: Record<string, Early>;
  }
}

export function earlyDataScript(room: boolean) {
  const always = "'/api/tasks?date='+d+'&timezone='+z,'/api/bootstrap?timezone='+z";
  const withRoom = ",'/api/adventure?timezone='+z,'/api/room?timezone='+z";
  return `(function(){try{var z=encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone),n=new Date(),p=function(v){return v<10?'0'+v:v},d=n.getFullYear()+'-'+p(n.getMonth()+1)+'-'+p(n.getDate()),e=window.__early={};[${always}${room ? withRoom : ''}].forEach(function(u){e[u]={at:Date.now(),data:fetch(u,{cache:'no-store'}).then(function(r){return r.ok?r.json():null}).catch(function(){return null})}})}catch(x){}})();`;
}

export async function takeEarly<T>(url: string): Promise<T | null> {
  if (typeof window === 'undefined') return null;
  const early = window.__early?.[url];
  if (!early) return null;
  delete window.__early?.[url];
  if (Date.now() - early.at > EARLY_MAX_AGE_MS) return null;
  return ((await early.data) as T | null) ?? null;
}

export function dropEarlyData() {
  if (typeof window !== 'undefined') window.__early = undefined;
}
