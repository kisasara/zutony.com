import React from 'react';
import { useTable, useSortBy } from 'react-table';

import { getHSLColor, NEUT_BG } from '../utils/colorsUtil';
import { getStdRange } from '../utils/arrayMath';

function TeamRankingsTable(props) {
  const cats = props.cats;
  const selectedTeamIds = props.selectedTeamIds || [];
  const onToggleTeam = props.onToggleTeam;

  const data = React.useMemo(
    () => [...props.data].sort((a, b) => b.all - a.all),
    [props.data]
  );

  const catColorRange = React.useMemo(() => {
    const ranges = {};
    cats.forEach((cat) => {
      ranges[cat.name] = getStdRange(
        data.map((row) => row[cat.name]),
        1.5
      );
    });
    return ranges;
  }, [cats, data]);

  const columns = React.useMemo(() => {
    const teamHeaders = [
      { Header: 'Rk', accessor: 'seed' },
      {
        Header: 'Team',
        accessor: 'fullTeamName',
        alignLeft: true,
        Cell: ({ value }) => <>{(value || '').substring(0, 24)}</>,
      },
      {
        Header: 'Name',
        accessor: 'firstName',
        alignLeft: true,
        Cell: ({ value }) => <>{(value || '').substring(0, 12)}</>,
      },
      { Header: 'W', accessor: 'wins' },
      { Header: 'L', accessor: 'losses' },
    ];
    const catHeaders = cats.map((cat) => ({
      Header: cat.display,
      accessor: cat.name,
      sortType: 'basic',
      isCat: true,
      Cell: ({ value }) => (
        <>{typeof value === 'number' ? value.toFixed(2) : ''}</>
      ),
    }));

    return teamHeaders.concat(catHeaders);
    // eslint-disable-next-line
  }, [cats]);

  const { getTableProps, getTableBodyProps, headerGroups, rows, prepareRow } =
    useTable({ columns, data }, useSortBy);

  return (
    <div className='zs-tbl-frame'>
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
            const tid = row.original.teamId;
            const isSelected = selectedTeamIds.includes(tid);
            const rowNeutralBg = isSelected ? 'var(--dt-sel-bg)' : NEUT_BG;

            return (
              <tr
                {...row.getRowProps()}
                className='clickable'
                onClick={() => onToggleTeam && onToggleTeam(tid)}
              >
                {row.cells.map((cell) => {
                  let bg = rowNeutralBg;
                  if (cell.column.isCat && typeof cell.value === 'number') {
                    const r = catColorRange[cell.column.id];
                    bg = getHSLColor(cell.value, r[0], r[1]) || NEUT_BG;
                  }
                  return (
                    <td
                      {...cell.getCellProps()}
                      className={cell.column.alignLeft ? 'l' : ''}
                      style={{ background: bg }}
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
  );
}

export default TeamRankingsTable;
