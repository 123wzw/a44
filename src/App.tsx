import React, { useState, useEffect, useRef } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { open } from '@tauri-apps/api/dialog';
import { useLogStore, LogFilter } from './store';

function App() {
  const {
    logFilePath,
    errorCount,
    warningCount,
    isWatching,
    filter,
    setLogFilePath,
    addLogs,
    clearLogs,
    setIsWatching,
    setFilter,
    getFilteredLogs,
  } = useLogStore();

  const filteredLogs = getFilteredLogs();
  const [error, setError] = useState<string | null>(null);
  const textAreaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (textAreaRef.current) {
      textAreaRef.current.scrollTop = textAreaRef.current.scrollHeight;
    }
  }, [filteredLogs]);

  useEffect(() => {
    let unlisten: (() => void) | null = null;

    const setupListener = async () => {
      try {
        console.log('设置事件监听器...');
        unlisten = await listen<string[]>('log_update', (event) => {
          console.log('收到日志更新事件:', event.payload);
          addLogs(event.payload);
        });
        console.log('事件监听器已设置');
      } catch (e) {
        console.error('设置监听器失败:', e);
        setError(`设置监听器失败: ${e}`);
      }
    };

    setupListener();

    return () => {
      if (unlisten) {
        unlisten();
      }
    };
  }, [addLogs]);

  useEffect(() => {
    if (logFilePath) {
      console.log('应用启动，自动开始监听上次的文件:', logFilePath);
      startWatching(logFilePath);
    }
  }, []);

  const selectFile = async () => {
    try {
      const selected = await open({
        filters: [{
          name: 'Log Files',
          extensions: ['log', 'txt']
        }],
        multiple: false,
      });

      console.log('选择的文件:', selected);

      if (selected && typeof selected === 'string') {
        setLogFilePath(selected);
        setError(null);
      }
    } catch (e) {
      setError('选择文件失败');
      console.error(e);
    }
  };

  const startWatching = async (path: string) => {
    try {
      setError(null);
      clearLogs();
      console.log('开始读取初始日志...');

      const initialLogs = await invoke<string[]>('read_initial_logs', { path });
      console.log('初始日志行数:', initialLogs.length);
      if (initialLogs.length > 0) {
        addLogs(initialLogs);
      }

      console.log('启动文件监听...');
      await invoke('start_watching', { path });
      setIsWatching(true);
      console.log('文件监听已启动');
    } catch (e) {
      setError(`启动监听失败: ${e}`);
      console.error('启动监听错误:', e);
    }
  };

  const stopWatching = async () => {
    try {
      await invoke('stop_watching');
      setIsWatching(false);
    } catch (e) {
      setError(`停止监听失败: ${e}`);
      console.error(e);
    }
  };

  const handleStart = () => {
    if (logFilePath) {
      startWatching(logFilePath);
    }
  };

  const handleClear = () => {
    clearLogs();
  };

  const handleFilterChange = (newFilter: LogFilter) => {
    setFilter(newFilter);
  };

  return (
    <div className="app">
      <header className="header">
        <h1>日志监控</h1>
      </header>

      <div className="stats-panel">
        <div className="stat-item error">
          <span className="stat-label">错误 (ERROR)</span>
          <span className="stat-value">{errorCount}</span>
        </div>
        <div className="stat-item warning">
          <span className="stat-label">警告 (WARNING)</span>
          <span className="stat-value">{warningCount}</span>
        </div>
      </div>

      <div className="controls">
        <button onClick={selectFile} className="btn btn-secondary">
          选择日志文件
        </button>
        {logFilePath && (
          <span className="file-path">
            {logFilePath}
          </span>
        )}
        <div className="action-buttons">
          {!isWatching ? (
            <button
              onClick={handleStart}
              className="btn btn-primary"
              disabled={!logFilePath}
            >
              开始监听
            </button>
          ) : (
            <button onClick={stopWatching} className="btn btn-danger">
              停止监听
            </button>
          )}
          <button onClick={handleClear} className="btn btn-secondary">
            清空日志
          </button>
        </div>
      </div>

      <div className="filter-controls">
        <span className="filter-label">日志级别过滤:</span>
        <button
          onClick={() => handleFilterChange('all')}
          className={`btn btn-filter ${filter === 'all' ? 'active' : ''}`}
        >
          显示所有
        </button>
        <button
          onClick={() => handleFilterChange('error')}
          className={`btn btn-filter btn-filter-error ${filter === 'error' ? 'active' : ''}`}
        >
          只看 ERROR
        </button>
        <button
          onClick={() => handleFilterChange('warning')}
          className={`btn btn-filter btn-filter-warning ${filter === 'warning' ? 'active' : ''}`}
        >
          只看 WARNING
        </button>
      </div>

      {error && (
        <div className="error-message">
          {error}
        </div>
      )}

      <div className="status-bar">
        <span className={`status ${isWatching ? 'active' : 'inactive'}`}>
          {isWatching ? '● 监听中' : '○ 未监听'}
        </span>
        <span className="log-count">
          显示 {filteredLogs.length} 条日志
          {filter !== 'all' && ` (共 ${useLogStore.getState().logs.length} 条)`}
        </span>
      </div>

      <div className="log-container">
        <textarea
          ref={textAreaRef}
          className="log-display"
          value={filteredLogs.join('\n')}
          readOnly
          placeholder={filter === 'all' ? "选择日志文件并开始监听..." : `没有匹配的 ${filter.toUpperCase()} 日志`}
        />
      </div>
    </div>
  );
}

export default App;
