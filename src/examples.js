export const EXAMPLES = [
  {
    key: 'example:matrices',
    name: '01-matrices.m',
    description: 'Matrix creation and arithmetic',
    content: `% Matrix operations
A = [1 2; 3 4];
B = [5 6; 7 8];

C = A + B
D = A * B
detA = det(A)
inverseA = inv(A)
`
  },
  {
    key: 'example:linear-algebra',
    name: '02-linear-algebra.m',
    description: 'Solve a linear system',
    content: `% Solve A*x = b
A = [3 1; 1 2];
b = [9; 8];

x = A \\ b
residual = A*x - b
eigenvalues = eig(A)
`
  },
  {
    key: 'example:signals',
    name: '03-signal-plot.m',
    description: 'Plot sine and cosine signals',
    content: `% Sample and plot two signals
t = 0:0.01:2*pi;
s1 = sin(t);
s2 = cos(t);

plot(t, s1, '-;sin(t);', t, s2, '-;cos(t);');
`
  },
  {
    key: 'example:surface',
    name: '04-surface-plot.m',
    description: 'Three-dimensional surface plot',
    content: `% A simple radial surface
x = -2:0.1:2;
y = -2:0.1:2;
[X, Y] = meshgrid(x, y);
R = sqrt(X.^2 + Y.^2);
Z = sin(R);

surf(X, Y, Z);
`
  }
];
