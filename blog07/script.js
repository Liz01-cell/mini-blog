// ============================================================================
// ГЛОБАЛЬНЫЕ КОНСТАНТЫ — настройка базовых параметров приложения
// ============================================================================

// Базовый путь к API-эндпоинтам (папка api в корне проекта)
const API = 'api';

// Получаем элемент навигации по ID для динамического обновления меню входа/выхода
const authEl = document.getElementById('nav-links');

// ============================================================================
// 1. ПРОВЕРКА АВТОРИЗАЦИИ И ОБНОВЛЕНИЕ МЕНЮ
// ============================================================================

// Асинхронная функция проверки статуса авторизации пользователя
async function checkAuth() {
    try {
        // Отправляем GET-запрос на сервер для проверки сессии
        // { credentials: 'include' } — обязательно для отправки куки с браузером
        const res = await fetch(`${API}/auth.php?action=status`, { credentials: 'include' });
        
        // Парсим ответ сервера из JSON в обычный JavaScript-объект
        const data = await res.json();
        
        // Если элемент навигации существует на текущей странице
        if (authEl) {
            // Очищаем все старые ссылки из меню (удаляем дочерние элементы в цикле)
            while (authEl.firstChild) authEl.removeChild(authEl.firstChild);
            
            // Если пользователь авторизован (сервер вернул authenticated: true)
            if (data.authenticated) {
                // Создаём ссылку на профиль
                const profileLink = document.createElement('a'); // создаём элемент <a>
                profileLink.href = 'profile.html'; // устанавливаем адрес перехода
                profileLink.textContent = 'Профиль'; // устанавливаем текст ссылки
                
                // Создаём ссылку для выхода из аккаунта
                const logoutLink = document.createElement('a'); // создаём элемент <a>
                logoutLink.href = '#'; // хеш-ссылка, чтобы не перезагружать страницу
                // При клике предотвращаем стандартное поведение и вызываем функцию logout()
                logoutLink.onclick = (e) => { e.preventDefault(); logout(); };
                logoutLink.textContent = 'Выйти'; // текст кнопки выхода
                
                // Добавляем созданные ссылки в навигационный блок
                authEl.appendChild(profileLink);
                authEl.appendChild(logoutLink);
            } else {
                // Если пользователь НЕ авторизован — показываем кнопку "Войти"
                const loginLink = document.createElement('a'); // создаём элемент <a>
                loginLink.href = 'auth.html'; // адрес страницы авторизации
                loginLink.textContent = 'Войти'; // текст ссылки
                authEl.appendChild(loginLink); // добавляем в навигацию
            }
        }
        // Возвращаем данные об авторизации (может использоваться в других местах)
        return data;
    } catch (e) { 
        // При ошибке сети или парсинга — выводим ошибку в консоль разработчика
        console.error(e); 
    }
}

// ============================================================================
// ЗАПУСК ПРИ ЗАГРУЗКЕ СТРАНИЦЫ — инициализация после полной загрузки DOM
// ============================================================================

// Слушаем событие полной загрузки HTML-документа
document.addEventListener('DOMContentLoaded', () => {
    // Сразу проверяем авторизацию, чтобы обновить меню навигации
    checkAuth();
    
    // Если на странице есть форма авторизации (страница auth.html) — инициализируем её логику
    if (document.getElementById('auth-form')) setupAuthPage();
    
    // Если на странице есть форма статьи (страница article-form.html) — инициализируем её логику
    if (document.getElementById('article-form')) setupArticleForm();
});

// ============================================================================
// 2. ЛОГИКА СТРАНИЦЫ ВХОДА/РЕГИСТРАЦИИ
// ============================================================================

// Функция настройки поведения формы авторизации/регистрации
function setupAuthPage() {
    // Получаем элементы формы, вкладок и блока email
    const form = document.getElementById('auth-form'); // сама форма
    const tabs = document.querySelectorAll('.tab'); // кнопки переключения вкладок
    const emailGroup = document.getElementById('email-group'); // блок с полем email
    // Если формы нет на странице — выходим из функции (защита от ошибок)
    if (!form) return;

    // Навешиваем обработчик клика на каждую вкладку
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            // Убираем класс 'active' со всех вкладок (сбрасываем выделение)
            tabs.forEach(t => t.classList.remove('active'));
            // Добавляем класс 'active' только на ту вкладку, по которой кликнули
            tab.classList.add('active');
            
            // Считываем режим работы из data-атрибута кнопки ('login' или 'register')
            const mode = tab.dataset.mode;
            // Записываем текущий режим в data-атрибут самой формы для использования при отправке
            form.dataset.mode = mode;
            
            // Показываем или скрываем поле email в зависимости от режима
            if (emailGroup) emailGroup.style.display = mode === 'register' ? 'block' : 'none';
        });
    });

    // Обработчик отправки формы
    form.addEventListener('submit', async (e) => {
        e.preventDefault(); // отменяем стандартную перезагрузку страницы при submit
        
        const alert = document.getElementById('alert-msg'); // элемент для вывода сообщений
        const mode = form.dataset.mode; // текущий режим: 'login' или 'register'
        
        // Получаем значения полей, удаляем пробелы по краям через trim()
        const login = form.login.value.trim(); // логин пользователя
        const password = form.password.value; // пароль (пробелы не обрезаем — могут быть частью пароля)
        // Email берём только если поле существует (при регистрации)
        const email = form.email ? form.email.value.trim() : '';

        // === КЛИЕНТСКАЯ ВАЛИДАЦИЯ (быстрая проверка перед отправкой на сервер) ===
        
        // Проверяем, что логин и пароль не пустые
        if (!login || !password) { showAlert(alert, 'Введите логин и пароль', 'error'); return; }
        
        // Если режим регистрации — проводим дополнительные проверки
        if (mode === 'register') {
            if (!email) { showAlert(alert, 'Введите email', 'error'); return; }
            // Минимальная длина пароля — 6 символов
            if (password.length < 6) { showAlert(alert, 'Пароль должен быть не менее 6 символов', 'error'); return; }
        }

        // Формируем объект данных для отправки на сервер
        const data = { login, password };
        // Если это регистрация — добавляем email в объект
        if (mode === 'register') data.email = email;

        try {
            // Отправляем POST-запрос на сервер
            const res = await fetch(`${API}/auth.php?action=${mode}`, {
                method: 'POST', // метод запроса
                headers: { 'Content-Type': 'application/json' }, // сообщаем, что шлём JSON
                credentials: 'include', // передаём куки для работы сессий
                body: JSON.stringify(data) // преобразуем объект в JSON-строку
            });
            
            // Парсим ответ сервера
            const json = await res.json();

            // Если статус ответа успешный (200-299)
            if (res.ok) {
                // Показываем сообщение об успехе
                showAlert(alert, json.message, 'success');
                // Через 1.5 секунды перенаправляем пользователя
                setTimeout(() => {
                    // После регистрации — на страницу входа, после входа — на главную
                    window.location.href = mode === 'register' ? 'auth.html' : 'index.html';
                }, 1500);
            } else {
                // Если сервер вернул ошибку — показываем текст ошибки
                showAlert(alert, json.error, 'error');
            }
        } catch (err) {
            // При ошибке сети (сервер недоступен) — показываем соответствующее сообщение
            showAlert(alert, 'Ошибка сети: ' + err.message, 'error');
        }
    });
}

// ============================================================================
// 3. ЛОГИКА СТРАНИЦЫ СОЗДАНИЯ/РЕДАКТИРОВАНИЯ СТАТЬИ
// ============================================================================

// Функция настройки формы создания/редактирования статьи
function setupArticleForm() {
    // Получаем элементы формы и полей ввода
    const form = document.getElementById('article-form'); // сама форма
    const titleInput = document.getElementById('title'); // поле названия
    const contentInput = document.getElementById('content'); // поле текста
    const imageInput = document.getElementById('image-upload'); // скрытый input type="file"
    const previewImg = document.getElementById('image-preview'); // тег <img> для предпросмотра
    const alertMsg = document.getElementById('alert-msg'); // элемент для сообщений
    // Если формы нет — выходим
    if (!form) return;

    // === ОПРЕДЕЛЕНИЕ РЕЖИМА: создание новой или редактирование существующей ===
    
    // Считываем параметры из URL (например, ?id=5)
    const params = new URLSearchParams(window.location.search);
    const articleId = params.get('id'); // получаем ID статьи из query-параметра
    // Если articleId существует и не пуст — это режим редактирования
    const isEdit = !!articleId;

    // Если это режим редактирования
    if (isEdit) {
        loadArticleForEdit(articleId); // загружаем старые данные статьи в поля формы
        // Меняем заголовок страницы для понимания пользователем контекста
        const h1 = document.querySelector('h1');
        if (h1) h1.textContent = 'Редактирование статьи';
    }

    // === ОБРАБОТКА ВЫБОРА КАРТИНКИ (ПРЕДПРОСМОТР) ===
    
    if (imageInput) {
        // Слушаем событие изменения выбранного файла
        imageInput.addEventListener('change', function() {
            const file = this.files[0]; // берём первый выбранный файл
            if (file) {
                const reader = new FileReader(); // создаём читатель файлов
                // Когда файл прочитан — ставим его base64-содержимое в src картинки
                reader.onload = function(e) {
                    previewImg.src = e.target.result; // устанавливаем источник изображения
                    previewImg.style.display = 'block'; // показываем превью
                };
                reader.readAsDataURL(file); // читаем файл как Data URL (base64-строка)
            }
        });
    }

    // === ОТПРАВКА ФОРМЫ (СОЗДАНИЕ ИЛИ ОБНОВЛЕНИЕ) ===
    
    form.addEventListener('submit', async (e) => {
        e.preventDefault(); // отменяем стандартную отправку формы
        
        const title = titleInput.value.trim(); // получаем и очищаем название
        const content = contentInput.value.trim(); // получаем и очищаем текст
        
        // === ВАЛИДАЦИЯ ПОЛЕЙ ===
        if (!title || !content) { showAlert(alertMsg, 'Заполните название и текст статьи', 'error'); return; }
        // Проверка: название не более 100 символов
        if (title.length > 100) { showAlert(alertMsg, 'Название статьи не должно превышать 100 символов', 'error'); return; }
        // Проверка: текст не менее 100 символов
        if (content.length < 100) { showAlert(alertMsg, 'Текст статьи должен быть не менее 100 символов (сейчас: ' + content.length + ')', 'error'); return; }

        // Создаём FormData — специальный объект для отправки файлов и данных формы
        const formData = new FormData(form);
        
        // Базовый URL и метод по умолчанию (создание новой статьи)
        let url = `${API}/articles.php`;
        let method = 'POST';
        
        // Если редактируем — меняем URL и добавляем параметр _method=PUT
        if (isEdit) {
            // Используем трюк: отправляем POST, но с параметром _method=PUT,
            // так как браузеры плохо работают с прямым PUT через формы
            url = `${API}/articles.php?id=${articleId}&_method=PUT`;
        }

        try {
            // Отправляем запрос на сервер
            // Важно: НЕ указываем Content-Type вручную — браузер сам выставит правильный boundary для FormData
            const res = await fetch(url, {
                method: method, // POST или POST с _method=PUT
                credentials: 'include', // передаём куки для авторизации
                body: formData // тело запроса — объект FormData
            });
            
            const json = await res.json(); // парсим ответ

            if (res.ok) {
                // При успехе — показываем сообщение и перенаправляем в профиль
                showAlert(alertMsg, json.message, 'success');
                setTimeout(() => {
                    window.location.href = 'profile.html';
                }, 1500);
            } else {
                // При ошибке сервера — показываем текст ошибки
                showAlert(alertMsg, json.error || 'Ошибка сохранения', 'error');
            }
        } catch (err) {
            // При ошибке сети — логируем и показываем сообщение
            console.error(err);
            showAlert(alertMsg, 'Ошибка сети: ' + err.message, 'error');
        }
    });
}

// ============================================================================
// ЗАГРУЗКА ДАННЫХ ДЛЯ РЕДАКТИРОВАНИЯ
// ============================================================================

// Асинхронная функция загрузки данных существующей статьи в форму
async function loadArticleForEdit(id) {
    // Получаем поля формы для заполнения
    const titleInput = document.getElementById('title');
    const contentInput = document.getElementById('content');
    const previewImg = document.getElementById('image-preview');
    const alertMsg = document.getElementById('alert-msg');
    
    try {
        // Запрашиваем данные статьи по ID
        // &t=${Date.now()} — добавляем уникальный параметр для обхода кэша браузера
        const res = await fetch(`${API}/articles.php?id=${id}&t=${Date.now()}`, { credentials: 'include' });
        
        // Если статья не найдена (404) — выбрасываем ошибку
        if (!res.ok) throw new Error('Статья не найдена');
        
        const article = await res.json(); // парсим данные статьи
        
        // Заполняем поля формы полученными данными
        titleInput.value = article.title; // устанавливаем название
        contentInput.value = article.content; // устанавливаем текст
        
        // Если есть изображение в base64 — показываем его в превью
        if (article.image_base64) {
            previewImg.src = article.image_base64;
            previewImg.style.display = 'block';
        }
    } catch (e) {
        // При ошибке — показываем сообщение пользователю
        showAlert(alertMsg, 'Ошибка загрузки статьи: ' + e.message, 'error');
    }
}

// ============================================================================
// 4. ВЫХОД ИЗ АККАУНТА
// ============================================================================

// Асинхронная функция выхода из системы
async function logout() {
    // Отправляем POST-запрос на эндпоинт logout для уничтожения сессии на сервере
    await fetch(`${API}/auth.php?action=logout`, { method: 'POST', credentials: 'include' });
    // Перенаправляем пользователя на главную страницу
    window.location.href = 'index.html';
}

// ============================================================================
// 5. ЗАГРУЗКА СПИСКА СТАТЕЙ (БЕЗ innerHTML — безопасный рендеринг)
// ============================================================================

// Асинхронная функция загрузки и отображения списка статей
async function loadArticles(userId = null) {
    // Получаем контейнер для списка статей
    const list = document.getElementById('articles-list');
    // Если контейнера нет — выходим
    if (!list) return;
    
    // === ПОКАЗ ИНДИКАТОРА ЗАГРУЗКИ ===
    // Очищаем список от старых элементов
    while (list.firstChild) list.removeChild(list.firstChild);
    // Создаём и настраиваем сообщение "Загрузка..."
    const loadingMsg = document.createElement('p');
    loadingMsg.style.textAlign = 'center'; loadingMsg.style.color = 'var(--text-muted)';
    loadingMsg.textContent = 'Загрузка...';
    list.appendChild(loadingMsg); // добавляем в список

    try {
        // Формируем URL для запроса
        let url = `${API}/articles.php?t=${Date.now()}`; // timestamp для обхода кэша
        // Если передан userId — добавляем фильтр по автору
        if (userId) url += `&user_id=${userId}`;
        
        // Отправляем запрос на сервер
        const res = await fetch(url, { credentials: 'include' });
        const articles = await res.json(); // парсим массив статей
        
        // === ОЧИСТКА И ВЫВОД РЕЗУЛЬТАТОВ ===
        while (list.firstChild) list.removeChild(list.firstChild); // очищаем "Загрузка..."
        
        // Если статей нет — показываем соответствующее сообщение
        if (!articles || articles.length === 0) {
            const noArticles = document.createElement('p');
            noArticles.style.textAlign = 'center'; noArticles.style.color = 'var(--text-muted)';
            noArticles.textContent = 'Статей пока нет';
            list.appendChild(noArticles);
            return;
        }

        // === РЕНДЕРИНГ КАЖДОЙ СТАТЬИ ===
        articles.forEach(a => {
            // Создаём карточку статьи
            const card = document.createElement('div');
            card.className = 'card';
            
            // === ОБРАБОТКА ИЗОБРАЖЕНИЯ ===
            if (a.image_base64) {
                // Если есть картинка — создаём <img>
                const img = document.createElement('img');
                img.src = a.image_base64; img.className = 'card-image'; img.alt = a.title;
                card.appendChild(img);
            } else {
                // Если картинки нет — создаём заглушку с иконкой
                const placeholder = document.createElement('div');
                placeholder.className = 'card-image';
                // Применяем стили через Object.assign для центрирования иконки
                Object.assign(placeholder.style, { display:'flex', alignItems:'center', justifyContent:'center', background:'var(--surface)', color:'var(--text-muted)', fontSize:'3rem' });
                placeholder.textContent = '📝';
                card.appendChild(placeholder);
            }
            
            // === КОНТЕНТ КАРТОЧКИ ===
            const contentDiv = document.createElement('div');
            contentDiv.className = 'card-content';
            
            // Ссылка на страницу статьи
            const link = document.createElement('a');
            link.href = `article.html?id=${a.id}`;
            // Заголовок статьи (используем textContent для защиты от XSS)
            const title = document.createElement('h3');
            title.textContent = a.title;
            link.appendChild(title);
            contentDiv.appendChild(link);
            
            // Мета-информация: автор и дата
            const meta = document.createElement('div');
            meta.className = 'meta';
            // Форматируем дату в русский формат
            const date = new Date(a.created_at).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
            meta.textContent = `Автор: ${a.author} · ${date}`;
            contentDiv.appendChild(meta);
            
            // === КНОПКИ РЕДАКТИРОВАНИЯ/УДАЛЕНИЯ (только в профиле автора) ===
            if (userId) {
                const btnGroup = document.createElement('div');
                btnGroup.className = 'btn-group'; btnGroup.style.marginTop = '15px';
                
                // Кнопка "Редактировать"
                const editBtn = document.createElement('a');
                editBtn.href = `article-form.html?id=${a.id}`;
                editBtn.className = 'btn-secondary';
                Object.assign(editBtn.style, { padding:'10px 20px', fontSize:'0.85rem' });
                editBtn.textContent = 'Редактировать';
                btnGroup.appendChild(editBtn);
                
                // Кнопка "Удалить"
                const deleteBtn = document.createElement('button');
                deleteBtn.className = 'btn-danger';
                Object.assign(deleteBtn.style, { padding:'10px 20px', fontSize:'0.85rem' });
                deleteBtn.textContent = 'Удалить';
                // При клике вызываем функцию удаления с подтверждением
                deleteBtn.onclick = () => deleteArticle(a.id);
                btnGroup.appendChild(deleteBtn);
                
                contentDiv.appendChild(btnGroup);
            }
            
            // Собираем карточку и добавляем в список
            card.appendChild(contentDiv);
            list.appendChild(card);
        });
    } catch (e) {
        // При ошибке загрузки — показываем сообщение об ошибке
        console.error('Error loading articles:', e);
        while (list.firstChild) list.removeChild(list.firstChild);
        const errMsg = document.createElement('p');
        errMsg.style.textAlign = 'center'; errMsg.style.color = 'var(--danger)';
        errMsg.textContent = 'Ошибка загрузки статей';
        list.appendChild(errMsg);
    }
}

// ============================================================================
// 6. ПРОСМОТР ОДНОЙ СТАТЬИ (БЕЗ innerHTML — безопасный рендеринг)
// ============================================================================

// Асинхронная функция загрузки и отображения одной статьи
async function loadArticle() {
    // Получаем ID статьи из параметров URL
    const params = new URLSearchParams(window.location.search);
    const id = params.get('id');
    // Получаем контейнер для вывода статьи
    const container = document.getElementById('article-view');
    // Если нет ID или контейнера — выходим
    if (!id || !container) return;
    
    // Показываем индикатор загрузки
    while (container.firstChild) container.removeChild(container.firstChild);
    const loading = document.createElement('p');
    loading.style.textAlign = 'center'; loading.textContent = 'Загрузка...';
    container.appendChild(loading);

    try {
        // Запрашиваем статью по ID с обходом кэша
        const res = await fetch(`${API}/articles.php?id=${id}&t=${Date.now()}`, { credentials: 'include' });
        // Если статья не найдена — выбрасываем ошибку
        if (!res.ok) throw new Error('Статья не найдена');
        
        const a = await res.json(); // парсим данные статьи
        // Форматируем дату публикации
        const date = new Date(a.created_at).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
        
        // Очищаем контейнер от индикатора загрузки
        while (container.firstChild) container.removeChild(container.firstChild);
        
        // === МЕТА-ИНФОРМАЦИЯ СТАТЬИ ===
        const metaDiv = document.createElement('div');
        metaDiv.className = 'article-meta';
        // Заголовок статьи
        const h1 = document.createElement('h1');
        h1.textContent = a.title; h1.style.marginBottom = '10px';
        metaDiv.appendChild(h1);
        // Автор и дата
        const metaText = document.createElement('p');
        metaText.textContent = `Автор: ${a.author} · ${date}`;
        metaDiv.appendChild(metaText);
        container.appendChild(metaDiv);
        
        // === ИЗОБРАЖЕНИЕ СТАТЬИ ===
        // Если есть изображение и оно не слишком большое (<500 КБ в base64)
        if (a.image_base64 && a.image_base64.length < 500000) {
            const imgWrapper = document.createElement('div');
            // Применяем стили через cssText для компактности
            imgWrapper.style.cssText = 'margin-bottom:32px;border-radius:16px;overflow:hidden;box-shadow:var(--shadow);';
            const img = document.createElement('img');
            img.src = a.image_base64; img.alt = a.title;
            img.style.cssText = 'width:100%;max-height:500px;object-fit:cover;';
            imgWrapper.appendChild(img);
            container.appendChild(imgWrapper);
        } else if (a.image_base64) {
            // Если изображение слишком большое — показываем сообщение
            const bigMsg = document.createElement('div');
            bigMsg.style.cssText = 'margin-bottom:32px;padding:60px;text-align:center;background:var(--primary-light);border-radius:16px;color:var(--text-muted);';
            bigMsg.textContent = '📷 Изображение слишком большое для предпросмотра';
            container.appendChild(bigMsg);
        }
        
        // === ТЕКСТ СТАТЬИ ===
        const contentDiv = document.createElement('div');
        contentDiv.className = 'article-content';
        // Разбиваем текст на строки по символу переноса \n
        const lines = a.content.split('\n');
        // Для каждой строки создаём <span> и добавляем <br> между ними
        lines.forEach((line, index) => {
            const span = document.createElement('span');
            span.textContent = line; // безопасно вставляем текст
            contentDiv.appendChild(span);
            // Добавляем <br> после каждой строки, кроме последней
            if (index < lines.length - 1) contentDiv.appendChild(document.createElement('br'));
        });
        container.appendChild(contentDiv);
    } catch (e) {
        // При ошибке — показываем сообщение в контейнере
        while (container.firstChild) container.removeChild(container.firstChild);
        const errDiv = document.createElement('div');
        errDiv.className = 'alert error';
        errDiv.textContent = e.message;
        container.appendChild(errDiv);
    }
}

// ============================================================================
// 7. УДАЛЕНИЕ СТАТЬИ
// ============================================================================

// Асинхронная функция удаления статьи по ID
async function deleteArticle(id) {
    // Спрашиваем подтверждение у пользователя перед удалением
    if (!confirm('Удалить статью?')) return;
    
    try {
        // Отправляем DELETE-запрос на сервер
        const res = await fetch(`${API}/articles.php?id=${id}`, {
            method: 'DELETE', credentials: 'include'
        });
        const json = await res.json(); // парсим ответ
        
        if (res.ok) {
            // При успехе — перезагружаем список статей
            const list = document.getElementById('articles-list');
            if (list) {
                // Берём userId из data-атрибута для фильтрации (если мы в профиле)
                const userId = list.dataset.userId || null;
                loadArticles(userId);
            }
        } else {
            // При ошибке сервера — показываем текст ошибки
            alert(json.error);
        }
    } catch (e) { 
        // При ошибке сети — показываем общее сообщение
        alert('Ошибка удаления'); 
    }
}

// ============================================================================
// УТИЛИТЫ — вспомогательные функции
// ============================================================================

// Функция показа сообщений об успехе или ошибке
function showAlert(element, text, type) {
    // Если элемента нет — выходим
    if (!element) return;
    // Устанавливаем текст сообщения
    element.textContent = text;
    // Применяем класс alert + тип (success/error) для стилизации
    element.className = `alert ${type}`;
    // Делаем элемент видимым
    element.style.display = 'block';
}

// ============================================================================
// АВТОЗАПУСК ФУНКЦИЙ ПРИ ЗАГРУЗКЕ СТРАНИЦЫ
// ============================================================================

// Если на странице есть список статей — запускаем их загрузку
if (document.getElementById('articles-list')) {
    const list = document.getElementById('articles-list');
    // Проверяем, есть ли фильтр по userId (для страницы профиля)
    loadArticles(list.dataset.userId || null);
}

// Если на странице есть контейнер для просмотра одной статьи — загружаем её
if (document.getElementById('article-view')) loadArticle();