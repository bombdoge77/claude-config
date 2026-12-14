import AddTodo from './components/AddTodo';
import TodoList from './components/TodoList';
import ThemeToggle from './components/ThemeToggle';

export default function App() {
  return (
    <div className="app">
      <header className="app-header">
        <div className="app-header-row">
          <h1 className="app-title">tasks<span>.</span></h1>
          <ThemeToggle />
        </div>
        <hr className="app-rule" />
      </header>
      <AddTodo />
      <TodoList />
    </div>
  );
}
