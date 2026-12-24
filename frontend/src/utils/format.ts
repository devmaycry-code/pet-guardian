export const currencyFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

export const dateFormatter = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'medium',
});

export const formatCurrency = (value: number) => currencyFormatter.format(value);

export const count = (total: number, one: string, many: string) =>
  `${total} ${total === 1 ? one : many}`;

const dateTimeFormatter = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'short',
  timeStyle: 'short',
});

export const formatDateTime = (value: string) =>
  dateTimeFormatter.format(new Date(value));

export const formatDate = (value: string) => dateFormatter.format(new Date(value));
