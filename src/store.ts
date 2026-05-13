import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export type LogFilter = 'all' | 'error' | 'warning';

interface LogStore {
  logFilePath: string | null;
  logs: string[];
  errorCount: number;
  warningCount: number;
  isWatching: boolean;
  filter: LogFilter;
  
  setLogFilePath: (path: string | null) => void;
  addLogs: (newLogs: string[]) => void;
  clearLogs: () => void;
  setIsWatching: (watching: boolean) => void;
  setFilter: (filter: LogFilter) => void;
  getFilteredLogs: () => string[];
}

const countLogLevels = (logs: string[]): { errors: number; warnings: number } => {
  let errors = 0;
  let warnings = 0;
  
  logs.forEach(log => {
    if (log.includes('ERROR')) errors++;
    if (log.includes('WARNING')) warnings++;
  });
  
  return { errors, warnings };
};

const filterLogs = (logs: string[], filter: LogFilter): string[] => {
  switch (filter) {
    case 'error':
      return logs.filter(log => log.includes('ERROR'));
    case 'warning':
      return logs.filter(log => log.includes('WARNING'));
    default:
      return logs;
  }
};

export const useLogStore = create<LogStore>()(
  persist(
    (set, get) => ({
      logFilePath: null,
      logs: [],
      errorCount: 0,
      warningCount: 0,
      isWatching: false,
      filter: 'all',
      
      setLogFilePath: (path) => {
        console.log('设置文件路径:', path);
        set({ logFilePath: path });
      },
      
      addLogs: (newLogs) => {
        const currentLogs = get().logs;
        const allLogs = [...currentLogs, ...newLogs];
        const { errors, warnings } = countLogLevels(newLogs);
        
        set({
          logs: allLogs,
          errorCount: get().errorCount + errors,
          warningCount: get().warningCount + warnings,
        });
      },
      
      clearLogs: () => set({ logs: [], errorCount: 0, warningCount: 0 }),
      
      setIsWatching: (watching) => set({ isWatching: watching }),
      
      setFilter: (filter) => set({ filter }),
      
      getFilteredLogs: () => {
        const { logs, filter } = get();
        return filterLogs(logs, filter);
      },
    }),
    {
      name: 'log-monitor-storage',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ logFilePath: state.logFilePath, filter: state.filter }),
    }
  )
);
