import { useEffect, useRef } from 'react';
import { ITableInstance } from '@/blocks/CanvasTable/typings';
import ContextMenu, { ContextMenuRef } from '@/components/ContextMenu';
import { createStyles } from 'antd-style';

export const useStyles = createStyles(({ css, token }) => {
  return {
    tooltipContainer: css`
      border-radius: 4px;
      background-color: ${token.colorBgBase};
      box-shadow: ${token.boxShadow};
      border: 1px solid ${token.colorBorderSecondary};
      padding: 6px;
      max-height: 200px;
      overflow: auto;
      word-break: break-all;
      box-sizing: border-box;
    `,
    copyButton: css`
      display: inline-block;
      text-align: center;
      margin-right: 6px;
      transform: translateY(2px);
    `,
  };
});

/** Show cell values on hover and allow time to move into the popup. */
const useTooltip = ({ tableInstance, tooltip }: { tableInstance: ITableInstance | null; tooltip?: boolean }) => {
  const contextMenuRef = useRef<ContextMenuRef>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const { styles } = useStyles();

  useEffect(() => {
    if (!tableInstance || !tooltip) return;
    let mouseenterTimeout: ReturnType<typeof setTimeout> | undefined;
    let mouseleaveTimeout: ReturnType<typeof setTimeout> | undefined;
    let isTooltipHovered = false;

    /** Cancel a pending popup before switching cells or dismissing it. */
    const clearMouseenterTimeout = () => {
      if (mouseenterTimeout !== undefined) {
        clearTimeout(mouseenterTimeout);
        mouseenterTimeout = undefined;
      }
    };

    /** Keep the popup open when the pointer returns to the cell or popup. */
    const clearMouseleaveTimeout = () => {
      if (mouseleaveTimeout !== undefined) {
        clearTimeout(mouseleaveTimeout);
        mouseleaveTimeout = undefined;
      }
    };

    /** Close the popup and cancel pending hover work. */
    const closeTooltip = () => {
      clearMouseenterTimeout();
      clearMouseleaveTimeout();
      contextMenuRef.current?.closeDropdown();
    };

    /** Give the pointer two seconds to reach the popup before hiding it. */
    const scheduleCloseTooltip = () => {
      clearMouseenterTimeout();
      clearMouseleaveTimeout();
      if (!isTooltipHovered) {
        mouseleaveTimeout = setTimeout(closeTooltip, 2000);
      }
    };

    /** Render the full value with hover protection for scrolling and copying. */
    const renderTooltip = (col: number, row: number) => (
      <div
        ref={tooltipRef}
        className={styles.tooltipContainer}
        onMouseEnter={() => {
          isTooltipHovered = true;
          clearMouseenterTimeout();
          clearMouseleaveTimeout();
        }}
        onMouseLeave={() => {
          isTooltipHovered = false;
          scheduleCloseTooltip();
        }}
      >
        {tableInstance.getCellValue(col, row)}
      </div>
    );

    /** Dismiss outside clicks immediately, including pending hover popups. */
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !tooltipRef.current?.contains(event.target)) {
        closeTooltip();
      }
    };

    const mouseenter_cell_id = tableInstance?.on('mouseenter_cell', (args) => {
      const { col, row, cellRange } = args;

      clearMouseenterTimeout();
      const isHeader = tableInstance.isHeader(col, row);

      if (isHeader) {
        return;
      }

      clearMouseleaveTimeout();
      mouseenterTimeout = setTimeout(() => {
        // Read the current pointer position.
        contextMenuRef?.current?.openDropdown({
          position: 'absolute',
          event: {
            clientX: cellRange?.bounds.x1,
            clientY: cellRange?.bounds.y2,
          },
          dropdownRender: renderTooltip(col, row),
        });
      }, 800);
    });

    const mouseleave_cell_id = tableInstance.on('mouseleave_cell', scheduleCloseTooltip);
    const mouseleave_table = tableInstance.on('mouseleave_table', scheduleCloseTooltip);
    document.addEventListener('pointerdown', onPointerDown, true);

    return () => {
      closeTooltip();
      tableInstance.off(mouseenter_cell_id);
      tableInstance.off(mouseleave_cell_id);
      tableInstance.off(mouseleave_table);
      document.removeEventListener('pointerdown', onPointerDown, true);
    };
  }, [tableInstance, tooltip, styles.tooltipContainer]);

  if (!tooltip) return null;

  return <ContextMenu ref={contextMenuRef} />;
};

export default useTooltip;
