import { useMemo } from 'react';
import { EditorType, SQLOptType } from '../../type';
import { useStyles } from './style';
import { DatabaseCapability, WorkspaceTabType } from '@/constants';
import { ShortcutAction, getEffectiveShortcutConfig, getShortcutLabel } from '@/constants/shortcut';
import { isDatabaseCapabilitySupported } from '@/utils/databaseJudgments';
import { useGlobalStore } from '@/store/global';
import SelectBoundInfo from '@/components/SelectBoundInfo';
import { IBoundInfo as IDBInfo } from '@/typings/workspace';
import historyService from '@/service/history';
import i18n from '@/i18n';
import { IconButton } from '@chat2db/ui';
import { keyboardKey } from '../../helper/utils';
import { useZoerStore } from '@/store/zoer';
import { isTemporaryId } from '@/utils';

interface OperationLineProps {
  active: boolean;
  type: EditorType;
  dbInfo: IDBInfo;
  hasEditorContent: boolean;
  setDBInfo: (dbInfo: IDBInfo) => void;
  action: (type: SQLOptType, params?: any) => void;
  isConsole?: boolean;
  contentDiffEnabled?: boolean;
}

const OperationLine = ({
  active,
  type,
  dbInfo,
  hasEditorContent,
  setDBInfo,
  action,
  isConsole = true,
  contentDiffEnabled = false,
}: OperationLineProps) => {
  const { styles, cx } = useStyles();
  const shortcutOverrides = useGlobalStore((state) => state.shortcutOverrides);
  const getExecutionTitle = (shortcut: ShortcutAction) => {
    const { binding, label } = getEffectiveShortcutConfig(shortcut, shortcutOverrides);
    return [i18n(label as Parameters<typeof i18n>[0]), getShortcutLabel(binding)].filter(Boolean).join(' ');
  };

  const { zoerBoundInfo } = useZoerStore((state) => ({
    zoerBoundInfo: state.zoerBoundInfo,
  }));

  const showRunButton = useMemo(() => {
    return [WorkspaceTabType.CONSOLE, WorkspaceTabType.LocalSQLFile].includes(type);
  }, [type]);

  const showRoutineButtons = useMemo(() => {
    return (
      isDatabaseCapabilitySupported(dbInfo.databaseType, DatabaseCapability.ROUTINE_OPERATION) &&
      [WorkspaceTabType.FUNCTION, WorkspaceTabType.PROCEDURE].includes(type)
    );
  }, [dbInfo.databaseType, type]);

  const showSettingButton = useMemo(() => {
    if (showRoutineButtons) {
      return false;
    }
    if (zoerBoundInfo) {
      return false;
    }
    return true;
  }, [showRoutineButtons, zoerBoundInfo]);

  const showOptimizeButton = useMemo(() => {
    return showRunButton && !zoerBoundInfo;
  }, [showRunButton]);

  const showFormatButton = useMemo(() => {
    return !showRoutineButtons;
  }, [showRoutineButtons]);

  const showSaveFileButton = useMemo(() => {
    return [WorkspaceTabType.LocalSQLFile].includes(type);
  }, [type]);

  const showSaveButton = useMemo(() => {
    return [WorkspaceTabType.CONSOLE].includes(type) && dbInfo.consoleId && !isTemporaryId(dbInfo.consoleId);
  }, [type, dbInfo]);

  const showRunViewButton = useMemo(() => {
    return [WorkspaceTabType.VIEW].includes(type);
  }, [type, dbInfo]);

  const showSaveFunctionButton = useMemo(() => {
    return [
      WorkspaceTabType.VIEW,
      WorkspaceTabType.TRIGGER,
    ].includes(type);
  }, [type, dbInfo]);

  const showSaveFileToDesktopButton = useMemo(() => {
    return !showRoutineButtons;
  }, [showRoutineButtons]);

  const showRunSigleSQLButton = useMemo(() => {
    return [WorkspaceTabType.CONSOLE, WorkspaceTabType.LocalSQLFile].includes(type);
  }, [type, dbInfo]);

  const showSelectDBInfoComponent = useMemo(() => {
    return [WorkspaceTabType.CONSOLE, WorkspaceTabType.LocalSQLFile].includes(type);
  }, [type]);

  const handleChangeDBInfo = (_dbInfo: IDBInfo) => {
    // A saved console keeps the name its owner gave it: switching the datasource re-points the
    // binding, it does not rename the record. Only a console still carrying the generated default
    // name follows its binding to a new generated name.
    const nameCustomized = _dbInfo.nameCustomized ?? dbInfo.nameCustomized ?? undefined;
    const nextDBInfo = {
      ..._dbInfo,
      nameCustomized,
    };
    setDBInfo(nextDBInfo);
    if (!nextDBInfo.consoleId || isTemporaryId(nextDBInfo.consoleId)) {
      return;
    }
    historyService.updateSavedConsole({
      id: nextDBInfo.consoleId,
      dataSourceId: nextDBInfo.dataSourceId,
      dataSourceName: nextDBInfo.dataSourceName,
      databaseName: nextDBInfo.databaseName,
      schemaName: nextDBInfo.schemaName,
      type: nextDBInfo.databaseType,
      nameCustomized,
    });
  };

  const shouldDisableActionButton = !hasEditorContent;

  return (
    <div className={styles.consoleOptionsWrapper}>
      <div className={styles.consoleOptionsLeft}>
        {showRunButton && (
          <>
            <IconButton
              code="icon-play"
              size="sm"
              title={getExecutionTitle(ShortcutAction.SqlExecuteAll)}
              className={cx(styles.operatingButtonIcon, styles.iconButtonPlay)}
              onClick={() => {
                action(SQLOptType.EXECUTE_SQL);
              }}
            />
          </>
        )}

        {showRunSigleSQLButton && (
          <IconButton
            className={styles.operatingButtonIcon}
            code="icon-play1"
            size="sm"
            disabled={shouldDisableActionButton}
            title={getExecutionTitle(ShortcutAction.SqlExecuteAtCursor)}
            onClick={() => {
              action(SQLOptType.EXECUTE_SINGLE_SQL);
            }}
          />
        )}
        {showRunButton && (
          <IconButton
            className={styles.operatingButtonIcon}
            code="icon-sort-ascending1"
            size="sm"
            disabled={shouldDisableActionButton}
            title={i18n('common.button.explain')}
            onClick={() => {
              action(SQLOptType.EXPLAIN_SQL);
            }}
          />
        )}

        {(showRunSigleSQLButton || showRunButton) && <div className={styles.partingLine} />}

        {showRoutineButtons && (
          <>
            <IconButton
              code="icon-play"
              size="sm"
              title={i18n('workspace.routine.button.invoke')}
              className={cx(styles.operatingButtonIcon, styles.iconButtonPlay)}
              onClick={() => {
                action(SQLOptType.EXECUTE_ROUTINE);
              }}
            />
            <IconButton
              className={styles.operatingButtonIcon}
              code="icon-upload"
              size="sm"
              disabled={shouldDisableActionButton}
              title={i18n('workspace.routine.button.apply')}
              onClick={() => {
                action(SQLOptType.APPLY_ROUTINE_DDL);
              }}
            />
            <IconButton
              className={styles.operatingButtonIcon}
              code="icon-refresh"
              size="sm"
              title={i18n('workspace.routine.button.refresh')}
              onClick={() => {
                action(SQLOptType.REFRESH_ROUTINE_DDL);
              }}
            />
            <IconButton
              className={styles.operatingButtonIcon}
              code="icon-huigun"
              size="sm"
              disabled={shouldDisableActionButton}
              title={i18n('workspace.routine.button.revert')}
              onClick={() => {
                action(SQLOptType.REVERT_ROUTINE_DDL);
              }}
            />
          </>
        )}

        {showRoutineButtons && contentDiffEnabled && (
          <IconButton
            className={styles.operatingButtonIcon}
            code="icon-switch-horizontal"
            size="sm"
            title={i18n('monaco.text.showDiff')}
            onClick={() => {
              action(SQLOptType.OPEN_CONTENT_DIFF);
            }}
          />
        )}

        {showSaveFileButton && isConsole && (
          <IconButton
            className={styles.operatingButtonIcon}
            code="icon-Vector"
            size="sm"
            disabled={shouldDisableActionButton}
            title={i18n('common.button.save') + ' ' + [keyboardKey.command, 'S'].join('+')}
            onClick={() => {
              action(SQLOptType.SAVE_FILE);
            }}
          />
        )}

        {showSaveButton && isConsole && (
          <IconButton
            className={styles.operatingButtonIcon}
            code="icon-Vector"
            size="sm"
            disabled={shouldDisableActionButton}
            title={i18n('common.button.save') + ' ' + [keyboardKey.command, 'S'].join('+')}
            onClick={() => {
              action(SQLOptType.SAVE_SQL);
            }}
          />
        )}

        {showRunViewButton && (
          <IconButton
            className={styles.operatingButtonIcon}
            code="icon-yulan1"
            size="sm"
            disabled={shouldDisableActionButton}
            title={i18n('common.title.preview')}
            onClick={() => {
              action(SQLOptType.EXECUTE_TABLE, { tableName: dbInfo.viewName! });
            }}
          />
        )}

        {showSaveFunctionButton && (
          <IconButton
            className={styles.operatingButtonIcon}
            code="icon-Vector"
            size="sm"
            disabled={shouldDisableActionButton}
            title={i18n('common.button.save')}
            onClick={() => {
              action(SQLOptType.EXECUTE_SQL);
            }}
          />
        )}

        {showSaveFileToDesktopButton && isConsole && (
          <IconButton
            className={styles.operatingButtonIcon}
            code="icon-lingcunwei"
            size="sm"
            disabled={shouldDisableActionButton}
            title={i18n('common.text.saveAsSQLFile')}
            onClick={() => {
              action(SQLOptType.SAVE_FILE_TO_DESKTOP);
            }}
          />
        )}

        {showFormatButton && (
          <IconButton
            className={styles.operatingButtonIcon}
            code="icon-geshihua"
            size="sm"
            disabled={shouldDisableActionButton}
            title={i18n('common.button.format')}
            onClick={() => {
              action(SQLOptType.FORMAT_SQL);
            }}
          />
        )}

        {!showRoutineButtons && contentDiffEnabled && (
          <IconButton
            className={styles.operatingButtonIcon}
            code="icon-switch-horizontal"
            size="sm"
            title={i18n('monaco.text.showDiff')}
            onClick={() => {
              action(SQLOptType.OPEN_CONTENT_DIFF);
            }}
          />
        )}

        {showOptimizeButton && (
          <>
            <div className={styles.partingLine} />
            <IconButton
              className={styles.operatingButtonIcon}
              code="icon-inbox-in"
              size="sm"
              disabled={shouldDisableActionButton}
              title={i18n('common.button.optimize')}
              onClick={() => {
                action(SQLOptType.SQL_OPTIMIZER);
              }}
            />
          </>
        )}

        {showSettingButton && (
          <>
            <div className={styles.partingLine} />
            <IconButton
              className={styles.operatingButtonIcon}
              code="icon-setting"
              size="sm"
              // title={i18n('common.button.setting')}
              onClick={() => {
                action(SQLOptType.OPEN_SETTINGS);
              }}
            />
          </>
        )}
      </div>

      {showSelectDBInfoComponent && !zoerBoundInfo && active && (
        <SelectBoundInfo boundInfo={dbInfo} onChangeDBInfo={handleChangeDBInfo} />
      )}
    </div>
  );
};

export default OperationLine;
