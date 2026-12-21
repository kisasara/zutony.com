import React from 'react';
import { useTable, useSortBy } from 'react-table';

import { getHSLColor, NEUT_BG } from '../utils/colorsUtil';
import { getCatInverse } from '../utils/categoryUtils';

function RosterTable(props) {
  const cats = props.cats;
  const catColorRange = props.catColorRange;
  const statType = props.statType;
  const scoringType = props.scoringType;

  const data = React.useMemo(
    () =>
      [...props.data].sort((a, b) => {
        const aa = a.all ?? a.pts;
        const bb = b.all ?? b.pts;
        if (aa == null) return 1;
        if (bb == null) return -1;
        return bb - aa;
      }),
    [props.data]
  );

  const columns = React.useMemo(() => {
    const teamHeaders = [
      {
        Header: 'Player',
        accessor: 'playerName',
        alignLeft: true,
      },
      {
        Header: 'Rk',
        accessor: 'ranking',
        Cell: ({ value }) => (
          <>{typeof value === 'number' ? Math.round(value) : ''}</>
        ),
      },
    ];
    const catHeaders = cats.map((cat) => ({
      Header: cat.display,
      accessor: cat.name,
      sortType: 'basic',
      isCat: true,
      Cell: ({ value }) => {
        if (typeof value !== 'number' || Number.isNaN(value)) return '';
        const isPoints =
          scoringType === 'H2H_POINTS' && statType === 'statRatings';
        const digits = isPoints ? 0 : 2;
        let out = value.toFixed(digits);
        if (
          statType === 'stats' &&
          (cat.name === 'fgPer' || cat.name === 'ftPer') &&
          out.startsWith('0.')
        ) {
          out = out.slice(1);
        }
        return <>{out}</>;
      },
    }));

    return teamHeaders.concat(catHeaders);
    // eslint-disable-next-line
  }, [cats, statType, scoringType]);

  const { getTableProps, getTableBodyProps, headerGroups, rows, prepareRow } =
    useTable({ columns, data }, useSortBy);

  return (
    <div className={`zs-card ${props.single ? 'zs-fit-desktop' : ''}`}>
      <div className='zs-card-head'>
        <span className='zs-card-title'>
          {props.fullTeamName}
          {props.managerName ? (
            <span
              className='subtext'
              style={{ fontWeight: 400, fontSize: 12, marginLeft: 5 }}
            >
              ({props.managerName})
            </span>
          ) : null}
        </span>
        <span className='subtext num' style={{ fontSize: 12 }}>
          {data.length} players
        </span>
      </div>
      <div className='zs-tbl-frame-inner'>
        <table {...getTableProps()} className='zs-dt'>
          <thead>
            {headerGroups.map((headerGroup) => (
              <tr {...headerGroup.getHeaderGroupProps()}>
                {headerGroup.headers.map((column) => (
                  <th
                    {...column.getHeaderProps(column.getSortByToggleProps())}
                    className={`sortable ${column.alignLeft ? 'l' : ''}`}
                  >
                    {column.render('Header')}
                    {column.isSorted ? (
                      <span style={{ marginLeft: 2 }}>
                        {column.isSortedDesc ? '▼' : '▲'}
                      </span>
                    ) : null}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody {...getTableBodyProps()}>
            {rows.map((row) => {
              prepareRow(row);
              return (
                <tr {...row.getRowProps()}>
                  {row.cells.map((cell) => {
                    let bg = NEUT_BG;
                    if (cell.column.isCat && typeof cell.value === 'number') {
                      const r = catColorRange[cell.column.id];
                      const inv =
                        statType === 'stats'
                          ? getCatInverse(cell.column.id)
                          : false;
                      bg = getHSLColor(cell.value, r[0], r[1], inv) || NEUT_BG;
                    }
                    const isPlayerCol = cell.column.id === 'playerName';
                    return (
                      <td
                        {...cell.getCellProps()}
                        className={cell.column.alignLeft ? 'l' : ''}
                        style={{
                          background: bg,
                          ...(isPlayerCol
                            ? {
                                maxWidth: 135,
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                              }
                            : {}),
                        }}
                        title={isPlayerCol ? row.original.playerName : undefined}
                      >
                        {cell.render('Cell')}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default RosterTable;
