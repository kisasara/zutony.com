import React from 'react';
import { useTable, useSortBy } from 'react-table';

import { categoryDetails } from '../utils/categoryUtils';
import { getHSLColor, NEUT_BG } from '../utils/colorsUtil';

function TotalsTable(props) {
  const getPercent = (values) => {
    const denom = values[0] + values[1];
    return denom !== 0 ? (values[0] * 100) / denom : 100;
  };

  const showPercent = (cell) => (
    <React.Fragment>{getPercent(cell.value).toFixed(0)}</React.Fragment>
  );

  const sortPercent = (rowA, rowB, id) => {
    const percentA = getPercent(rowA.values[id]);
    const percentB = getPercent(rowB.values[id]);
    if (percentA > percentB) return -1;
    if (percentB > percentA) return 1;
    return 0;
  };

  const data = React.useMemo(
    () => [...props.data].sort((a, b) => a.seed - b.seed),
    [props.data]
  );

  const cats = React.useMemo(
    () =>
      categoryDetails.filter((cat) =>
        data.length ? Object.keys(data[0]).includes(cat.name) : false
      ),
    [data]
  );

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
      sortType: sortPercent,
      Cell: showPercent,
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
            return (
              <tr {...row.getRowProps()}>
                {row.cells.map((cell) => {
                  const val = cell.value;
                  let bg = NEUT_BG;
                  if (Array.isArray(val)) {
                    const denom = val[0] + val[1];
                    bg = getHSLColor(val[0], 0, denom) || NEUT_BG;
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

export default TotalsTable;
