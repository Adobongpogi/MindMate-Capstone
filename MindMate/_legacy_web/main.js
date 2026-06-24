const app = document.getElementById('app');

const screens = [
  {
    title: "Welcome to MindMate",
    description: "Your companion for mental wellness and support.",
    image: "/1.png"
  },
  {
    title: "Your Wellness, Our Priority",
    description: "Access guidance, resources, and counseling anytime.",
    image: "/2.png"
  },
  {
    title: "Safe & Confidential",
    description: "Your data and conversations are always private and secure.",
    image: "/3.png"
  },
  {
    title: "Stronger Together",
    description: "You are not alone. We are here to support you.",
    image: "/4.png"
  },
  {
    title: "Get Started",
    description: "Take the first step toward better mental health.",
    image: "/5.png"
  }
];

let currentIndex = 0;

function render() {
  const carouselHtml = screens.map((s, i) => `
    <div class="screen ${i === 0 ? 'active' : ''}">
      <div class="illustration-wrapper">
        <img src="${s.image}" class="illustration" alt="Illustration" />
      </div>
      <div class="content">
        <h1>${s.title}</h1>
        <p>${s.description}</p>
      </div>
    </div>
  `).join('');

  const dotsHtml = screens.map((_, i) => `<div class="dot ${i === 0 ? 'active' : ''}"></div>`).join('');

  app.innerHTML = `
    <div class="carousel" id="carousel">
      ${carouselHtml}
    </div>
    <div class="footer">
      <div class="pagination" id="pagination">
        ${dotsHtml}
      </div>
      <button class="btn" id="nextBtn">Next</button>
    </div>
  `;

  attachEvents();
}

function attachEvents() {
  const nextBtn = document.getElementById('nextBtn');
  const carousel = document.getElementById('carousel');
  const dots = document.querySelectorAll('.dot');
  const screenEls = document.querySelectorAll('.screen');

  function updateUI() {
    carousel.style.transform = `translateX(-${currentIndex * 20}%)`;
    
    dots.forEach((dot, i) => {
      dot.classList.toggle('active', i === currentIndex);
    });
    
    screenEls.forEach((screen, i) => {
      if (i === currentIndex) {
        screen.classList.add('active');
      } else {
        screen.classList.remove('active');
      }
    });

    if (currentIndex === screens.length - 1) {
      nextBtn.textContent = 'Get Started';
    } else {
      nextBtn.textContent = 'Next';
    }
  }

  nextBtn.addEventListener('click', () => {
    if (currentIndex < screens.length - 1) {
      currentIndex++;
      updateUI();
    } else {
      renderLogin();
    }
  });

  // Swipe Support
  let startX = 0;
  let endX = 0;

  app.addEventListener('touchstart', e => {
    startX = e.changedTouches[0].screenX;
  });

  app.addEventListener('touchend', e => {
    endX = e.changedTouches[0].screenX;
    handleSwipe();
  });

  let isDragging = false;
  app.addEventListener('mousedown', e => {
    isDragging = true;
    startX = e.screenX;
  });
  app.addEventListener('mouseup', e => {
    if(!isDragging) return;
    isDragging = false;
    endX = e.screenX;
    handleSwipe();
  });
  app.addEventListener('mouseleave', e => {
    if(!isDragging) return;
    isDragging = false;
    endX = e.screenX;
    handleSwipe();
  });

  function handleSwipe() {
    const threshold = 50;
    if (startX - endX > threshold && currentIndex < screens.length - 1) {
      currentIndex++;
      updateUI();
    } else if (endX - startX > threshold && currentIndex > 0) {
      currentIndex--;
      updateUI();
    }
  }
}

let signupData = {
  studentId: '',
  email: '',
  password: '',
  fullName: '',
  yearLevel: '',
  course: ''
};

window.userAppointments = [];
window.bookData = {
  type: '',
  date: '',
  time: ''
};

function renderLogin() {
  app.classList.add('show-login');
  
  app.innerHTML = `
    <div class="login-screen">
      <div class="login-content">
        <img src="/unc_logo.png" class="unc-logo" alt="UNC Logo" />
        
        <h2 class="login-title">Welcome Student</h2>
        <p class="login-desc">Login to access your student portal</p>
        
        <div class="input-group">
          <input type="text" id="studentId" placeholder="Student ID" />
        </div>
        
        <div class="input-group">
          <input type="password" id="password" placeholder="Password" />
        </div>
        
        <button class="btn btn-login" id="submitLoginBtn">Login</button>
        
        <div>
          <button class="forgot-btn" id="forgotBtn">Forgot Password?</button>
        </div>
        
        <p class="signup-text">Don't have an account? <span class="signup-link" id="signupBtn">Sign Up</span></p>
      </div>
    </div>
  `;
  
  document.getElementById('submitLoginBtn').addEventListener('click', () => {
    renderDashboard();
  });
  
  document.getElementById('forgotBtn').addEventListener('click', () => {
    renderForgotPassword();
  });
  
  document.getElementById('signupBtn').addEventListener('click', () => {
    renderSignupStep1();
  });
}

// Ensure the renderLogin function is globally available for inline onclick attributes
window.renderLogin = renderLogin;
window.renderSignupStep1 = renderSignupStep1;
window.renderSignupStep2 = renderSignupStep2;

function renderSignupStep1() {
  app.classList.add('show-login');
  app.innerHTML = `
    <div class="signup-screen">
      <div class="top-nav">
        <button class="back-btn" onclick="renderLogin()">←</button>
      </div>
      <div class="signup-header">
        <h2 class="signup-title">Hi Student! Let's Get You Started</h2>
        <p class="signup-subtitle">Please enter your official student ID and School Email to continue.</p>
      </div>
      
      <div class="progress-box">
        <span class="step-text">Step 1 of 4</span>
        <div class="progress-bar"><div class="progress-fill" style="width: 25%"></div></div>
      </div>
      
      <div class="signup-card">
        <div class="input-group">
          <label class="floating-label">Student ID</label>
          <input type="text" id="regStudentId" placeholder="Enter your Student ID" value="${signupData.studentId}" />
          <span class="input-hint">Your ID is provided by your school. Example: 11-23021</span>
        </div>
        
        <div class="input-group">
          <label class="floating-label">Student Email</label>
          <input type="email" id="regEmail" placeholder="Enter your Email" value="${signupData.email}" />
          <span class="input-hint">Your Email is provided by your school. Example: Frislim@unc.edu.ph</span>
        </div>
        
        <div class="input-group" style="margin-bottom: 8px;">
          <label class="floating-label">Password</label>
          <input type="password" id="regPassword" placeholder="Enter your Password" value="${signupData.password}" />
          <span class="input-hint">Enter your password. Example: 12345678</span>
        </div>
        
        <button class="btn btn-login" id="nextStep1Btn">Next &rarr;</button>
        
        <p class="signup-text">Already have an account? <span class="signup-link" onclick="renderLogin()">Log In</span></p>
      </div>
    </div>
  `;
  
  document.getElementById('nextStep1Btn').addEventListener('click', () => {
    signupData.studentId = document.getElementById('regStudentId').value;
    signupData.email = document.getElementById('regEmail').value;
    signupData.password = document.getElementById('regPassword').value;
    renderSignupStep2();
  });
}

function renderSignupStep2() {
  app.innerHTML = `
    <div class="signup-screen">
      <div class="top-nav">
        <button class="back-btn" onclick="renderSignupStep1()">←</button>
      </div>
      <div class="signup-header">
        <h2 class="signup-title">Tell Us About You!</h2>
        <p class="signup-subtitle">We'd love to know more about you!</p>
      </div>
      
      <div class="progress-box">
        <span class="step-text">Step 2 of 4</span>
        <div class="progress-bar"><div class="progress-fill" style="width: 50%"></div></div>
      </div>
      
      <div class="signup-card">
        <div class="input-group">
          <label class="floating-label">Full Name</label>
          <input type="text" id="regName" placeholder="Enter your Full Name" value="${signupData.fullName}" />
        </div>
        
        <div class="input-group">
          <label class="floating-label">Year Level</label>
          <input type="text" id="regYear" placeholder="Enter your Year Level" value="${signupData.yearLevel}" />
        </div>
        
        <div class="input-group" style="margin-bottom: 8px;">
          <label class="floating-label">Course</label>
          <input type="text" id="regCourse" placeholder="Enter your Course" value="${signupData.course}" />
        </div>
        
        <button class="btn btn-login" id="nextStep2Btn">Next &rarr;</button>
        
        <p class="signup-text">Already have an account? <span class="signup-link" onclick="renderLogin()">Log In</span></p>
      </div>
    </div>
  `;

  document.getElementById('nextStep2Btn').addEventListener('click', () => {
    signupData.fullName = document.getElementById('regName').value || 'Fris Lim';
    signupData.yearLevel = document.getElementById('regYear').value || '3rd Year';
    signupData.course = document.getElementById('regCourse').value || 'BS Computer Science';
    renderSignupStep3();
  });
}

function renderSignupStep3() {
  app.innerHTML = `
    <div class="signup-screen">
      <div class="top-nav">
        <button class="back-btn" onclick="renderSignupStep2()">←</button>
      </div>
      <div class="signup-header">
        <h2 class="signup-title" style="text-align: center;">Review & Create Account</h2>
      </div>
      
      <div class="progress-box" style="margin-top: 24px;">
        <div class="progress-row">
          <span class="step-text">Step 3 of 4</span>
          <span class="step-hint">Almost done!</span>
        </div>
        <div class="progress-bar"><div class="progress-fill" style="width: 75%"></div></div>
      </div>
      
      <h3 class="review-heading">Review Your Information</h3>
      
      <div class="signup-card review-card">
        <div class="review-item">
          <div class="review-icon user-icon"></div>
          <div class="review-content">
            <span class="review-label">Full Name</span>
            <span class="review-value">${signupData.fullName || 'Fris Lim'}</span>
          </div>
          <button class="edit-btn" onclick="renderSignupStep2()">Edit</button>
        </div>
        <div class="review-item">
          <div class="review-icon id-icon"></div>
          <div class="review-content">
            <span class="review-label">Student ID</span>
            <span class="review-value">${signupData.studentId || '10-24302'}</span>
          </div>
          <button class="edit-btn" onclick="renderSignupStep1()">Edit</button>
        </div>
        <div class="review-item">
          <div class="review-icon mail-icon"></div>
          <div class="review-content">
            <span class="review-label">Email Address</span>
            <span class="review-value">${signupData.email || 'frisnino.lim@unc.edu.ph'}</span>
          </div>
          <button class="edit-btn" onclick="renderSignupStep1()">Edit</button>
        </div>
        <div class="review-item" style="border-bottom: none;">
          <div class="review-icon lock-icon"></div>
          <div class="review-content">
            <span class="review-label">Password</span>
            <span class="review-value">********</span>
          </div>
          <button class="edit-btn" onclick="renderSignupStep1()">Edit</button>
        </div>
      </div>
      
      <div class="privacy-box">
        <div class="privacy-icon">🛡️</div>
        <div class="privacy-text">
          <strong style="color: #013237; font-size: 14px;">Your Privacy Matters</strong><br/>
          We protect your data with industry standard encryption and never share your personal information without consent.
        </div>
      </div>
      
      <div class="checkbox-group">
        <input type="checkbox" id="agreeTerms" />
        <label for="agreeTerms">I agree to the <a href="#">Terms of Service</a> and <a href="#">Data Privacy Policy</a></label>
      </div>
      
      <button class="btn btn-login" id="finishSignupBtn" style="margin-top: 16px;">Sign Up</button>
      
      <p class="signup-text" style="padding-bottom:24px;">Already have an account? <span class="signup-link" onclick="renderLogin()">Log In</span></p>
    </div>
  `;

  document.getElementById('finishSignupBtn').addEventListener('click', () => {
    const agree = document.getElementById('agreeTerms').checked;
    if (!agree) {
      alert("Please agree to the Terms of Service.");
      return;
    }
    renderSignupSuccess();
  });
}

function renderSignupSuccess() {
  app.innerHTML = `
    <div class="signup-screen" style="justify-content: center; padding-top: 0;">
      
      <div class="success-icon-wrapper">
        ✓
      </div>
      
      <div class="progress-box success-progress" style="width: 100%; max-width: 300px; margin: 0 auto 32px auto;">
        <span class="step-text">Step 4 of 4</span>
        <div class="progress-bar"><div class="progress-fill" style="width: 100%"></div></div>
      </div>
      
      <h2 class="signup-title" style="text-align:center; padding: 0 16px;">Account Successfully Created!</h2>
      <p class="signup-subtitle" style="text-align:center; padding: 0 16px; margin-bottom: 32px;">Welcome to MindMate — your student wellness and guidance companion.</p>
      
      <div class="pagination" style="justify-content:center; margin-bottom:40px;">
        <div class="dot active" style="background-color: #94a3b8; transform:scale(1)"></div>
        <div class="dot active" style="background-color: #64748b; transform:scale(1)"></div>
        <div class="dot active" style="background-color: #013237; transform:scale(1.2)"></div>
      </div>
      
      <div style="width: 100%; max-width: 320px; margin: 0 auto;">
        <button class="btn btn-login" onclick="renderDashboard()">Go to Home</button>
      </div>
    </div>
  `;
}

// Global scope
window.renderForgotPassword = renderForgotPassword;
window.renderCheckEmail = renderCheckEmail;
window.renderResetPassword = renderResetPassword;
window.renderResetSuccess = renderResetSuccess;
window.renderLinkExpired = renderLinkExpired;
window.renderDashboard = renderDashboard;
window.renderChatbot = renderChatbot;
window.renderAppointments = renderAppointments;
window.renderProfile = renderProfile;
window.renderBookAppointment = renderBookAppointment;
window.renderAppointmentSuccess = renderAppointmentSuccess;
window.renderJoinSession = renderJoinSession;
window.renderLiveSession = renderLiveSession;
window.renderAfterSession = renderAfterSession;
window.renderFeedback = renderFeedback;
window.renderThankYouFeedback = renderThankYouFeedback;
window.renderReschedule = renderReschedule;
window.renderSettings = renderSettings;
window.renderEditProfile = renderEditProfile;
window.makeEditable = makeEditable;
window.saveInlineEdit = saveInlineEdit;
window.saveProfileChanges = saveProfileChanges;

function getLockIcon() {
  return `<svg viewBox="0 0 24 24" class="recovery-icon" stroke="currentColor" stroke-width="2" fill="none"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>`;
}
function getEmailIcon() {
  return `<svg viewBox="0 0 24 24" class="recovery-icon" stroke="currentColor" stroke-width="2" fill="none"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path><polyline points="22,6 12,13 2,6"></polyline></svg>`;
}
function getWarningIcon() {
  return `<svg viewBox="0 0 24 24" class="recovery-icon" stroke="currentColor" stroke-width="2" fill="none" stroke-linejoin="round" stroke-linecap="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>`;
}
function getCheckIcon() {
  return `<svg viewBox="0 0 24 24" class="recovery-icon green" stroke="currentColor" stroke-width="3" fill="none"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
}

function renderForgotPassword() {
  app.classList.add('show-login');
  app.innerHTML = `
    <div class="signup-screen" style="background-color: #ffffff;">
      <div class="top-nav">
        <button class="back-btn" onclick="renderLogin()">←</button>
        <div class="top-nav-title">Forgot Password</div>
      </div>
      
      <div class="recovery-icon-wrapper">
        ${getLockIcon()}
      </div>
      
      <h2 class="signup-title" style="text-align:center;">Reset Your Password</h2>
      <p class="signup-subtitle" style="text-align:center; margin-bottom: 24px;">Enter your registered student email to reset your password.</p>
      
      <div class="input-group">
        <label class="floating-label" style="color:#64748b;">School Email</label>
        <input type="email" placeholder="Enter your school email" style="background:#ffffff;" />
      </div>
      
      <button class="btn btn-login" onclick="renderCheckEmail()">Send Reset Link</button>
      
      <div class="info-box">
        <div class="privacy-icon" style="color: #0000ee; font-size: 16px;">ℹ️</div>
        <div class="info-text">
          <strong style="color: #1e293b;">What happens next?</strong><br/>
          We'll send a password reset link to your email. Check your inbox and follow the instructions to create a new password.
        </div>
      </div>
      
      <p class="signup-text" style="margin-top:auto; padding-bottom: 24px;">Remembered your password? <span class="signup-link" onclick="renderLogin()">Log In</span></p>
    </div>
  `;
}

function renderCheckEmail() {
  app.innerHTML = `
    <div class="signup-screen" style="background-color: #ffffff;">
      <div class="top-nav">
        <button class="back-btn" onclick="renderForgotPassword()">←</button>
        <div class="top-nav-title">Check Your Email</div>
      </div>
      
      <div class="recovery-icon-wrapper">
        ${getEmailIcon()}
      </div>
      
      <h2 class="signup-title" style="text-align:center;">Check your school email!</h2>
      <p class="signup-subtitle" style="text-align:center; margin-bottom: 32px;">We've sent a password reset link to your school email address. Click the link inside your inbox to set a new password.</p>
      
      <button class="btn btn-login" onclick="renderResetPassword()">Open Email App</button>
      
      <div class="divider"></div>
      
      <p class="signup-text" style="margin-top:0;">Didn't receive the email?<br/><button class="link-btn" onclick="alert('Email resent!')">Resend email</button></p>
      
      <p class="signup-text" style="margin-top:auto; padding-bottom: 24px;">Still remember your password? Back to <span class="signup-link" onclick="renderLogin()">Login</span></p>
    </div>
  `;
}

function renderResetPassword() {
  app.innerHTML = `
    <div class="signup-screen" style="background-color: #ffffff;">
      <div class="top-nav">
        <button class="back-btn" onclick="renderCheckEmail()">←</button>
        <div class="top-nav-title">Reset Password</div>
      </div>
      
      <div class="recovery-icon-wrapper">
        ${getLockIcon()}
      </div>
      
      <h2 class="signup-title" style="text-align:center;">Create New Password</h2>
      <p class="signup-subtitle" style="text-align:center; margin-bottom: 24px;">Your new password must be different from previous used passwords.</p>
      
      <div class="input-group">
        <label class="floating-label" style="color:#64748b;">Enter New Password</label>
        <input type="password" placeholder="Enter your new password" style="background:#ffffff;" />
      </div>
      
      <div class="input-group">
        <label class="floating-label" style="color:#64748b;">Confirm New Password</label>
        <input type="password" placeholder="Confirm your new password" style="background:#ffffff;" />
      </div>
      
      <div class="info-box gray">
        <div class="info-text">
          <strong style="color: #1e293b;">Password must contain:</strong>
          <ul>
            <li>At least 8 characters</li>
            <li>One lowercase letter</li>
            <li>One number</li>
            <li>One uppercase letter</li>
          </ul>
        </div>
      </div>
      
      <button class="btn btn-login" style="margin-top:auto;" onclick="renderResetSuccess()">Reset Password</button>
    </div>
  `;
}

function renderResetSuccess() {
  app.innerHTML = `
    <div class="signup-screen" style="background-color: #ffffff; justify-content: center;">
      <div class="recovery-icon-wrapper" style="width: 100px; height: 100px; margin-bottom: 32px; background-color: #dcfce7;">
        ${getCheckIcon()}
      </div>
      
      <h2 class="signup-title" style="text-align:center;">Password Successfully Reset!</h2>
      <p class="signup-subtitle" style="text-align:center; margin-bottom: 40px;">You can now log in with your new password.</p>
      
      <div style="width: 100%; max-width: 320px; margin: 0 auto;">
        <button class="btn btn-login" onclick="renderLogin()">Go to Login</button>
      </div>
    </div>
  `;
}

function renderLinkExpired() {
  // A bonus function as requested but may not be directly reachable via linear flow.
  // We'll leave it available if needed.
  app.innerHTML = `
    <div class="signup-screen" style="background-color: #ffffff; justify-content: center;">
      <div class="recovery-icon-wrapper" style="margin-bottom: 32px;">
        ${getWarningIcon()}
      </div>
      
      <h2 class="signup-title" style="text-align:center;">Link Expired</h2>
      <p class="signup-subtitle" style="text-align:center; margin-bottom: 40px;">This link has expired or is invalid. Please request a new one.</p>
      
      <div style="width: 100%; max-width: 320px; margin: 0 auto;">
        <button class="btn btn-login" onclick="renderForgotPassword()">Resend Reset Link</button>
        <div style="text-align:center;">
          <button class="link-btn gray" onclick="renderLogin()">Back to Login</button>
        </div>
      </div>
    </div>
  `;
}

// -----------------------------
// MAIN DASHBOARD & TABS
// -----------------------------
function getBottomNavHtml(activeTab) {
  return `
    <div class="bottom-nav">
      <div class="nav-item ${activeTab === 'home' ? 'active' : ''}" onclick="renderDashboard()">
        <svg viewBox="0 0 24 24" class="nav-svg" fill="currentColor"><path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/></svg>
        <div class="nav-text">Home</div>
      </div>
      <div class="nav-item ${activeTab === 'appointments' ? 'active' : ''}" onclick="renderBookAppointment()">
        <svg viewBox="0 0 24 24" class="nav-svg" fill="currentColor"><path d="M19 3h-1V1h-2v2H8V1H6v2H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H5V8h14v11z"/></svg>
        <div class="nav-text">Appointments</div>
      </div>
      <div class="nav-item ${activeTab === 'messages' ? 'active' : ''}" onclick="renderChatbot()">
        <svg viewBox="0 0 24 24" class="nav-svg" fill="currentColor"><path d="M20 2H4c-1.1 0-1.99.9-1.99 2L2 22l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-2 12H6v-2h12v2zm0-3H6V9h12v2zm0-3H6V6h12v2z"/></svg>
        <div class="nav-text">Messages</div>
      </div>
      <div class="nav-item ${activeTab === 'profile' ? 'active' : ''}" onclick="renderProfile()">
        <svg viewBox="0 0 24 24" class="nav-svg" fill="currentColor"><path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/></svg>
        <div class="nav-text">Profile</div>
      </div>
    </div>
  `;
}

function renderDashboard() {
  app.innerHTML = `
    <div class="dashboard-screen">
      <div class="dash-scroll">
      
        <div class="dash-header">
          <div class="dash-logo-container">
            <div class="dash-logo">🌱</div>
            MindMate
          </div>
          <div class="dash-menu" onclick="alert('Menu clicked')">☰</div>
        </div>
        
        <div class="dash-content">
          
          <div class="profile-card">
            <div class="profile-clickable" onclick="renderSettings()">
              <img class="profile-img" src="https://ui-avatars.com/api/?name=Fris+Lim&background=16A34A&color=fff&size=128" alt="Profile" />
              <div class="profile-info">
                <div class="profile-name">${signupData.fullName || 'Fris Lim'}</div>
                <div class="profile-email">${signupData.email || 'frisnino.lim@unc.edu.ph'}</div>
                <div class="profile-badges">
                  <span class="badge badge-gray">ID: ${signupData.studentId || '10-24302'}</span>
                  <span class="badge badge-green">Year 3</span>
                </div>
              </div>
            </div>
          </div>
          
          <div class="dash-card">
            <div class="section-title"><span class="section-icon">💚</span> How are you feeling today?</div>
            <div class="mood-grid">
              <div class="mood-btn" onclick="openChatbotForMood('happy')">
                <div class="mood-emoji">😊</div>
                <div class="mood-text">Joy</div>
              </div>
              <div class="mood-btn" onclick="openChatbotForMood('motivated')">
                <div class="mood-emoji">🚀</div>
                <div class="mood-text">Motivated</div>
              </div>
              <div class="mood-btn" onclick="openChatbotForMood('calm')">
                <div class="mood-emoji">😌</div>
                <div class="mood-text">Calm</div>
              </div>
              <div class="mood-btn" onclick="openChatbotForMood('anxious')">
                <div class="mood-emoji">😰</div>
                <div class="mood-text">Anxious</div>
              </div>
              <div class="mood-btn" onclick="openChatbotForMood('sad')">
                <div class="mood-emoji">😢</div>
                <div class="mood-text">Sad</div>
              </div>
              <div class="mood-btn" onclick="openChatbotForMood('frustrated')">
                <div class="mood-emoji">😤</div>
                <div class="mood-text">Frustrated</div>
              </div>
            </div>
          </div>
          
          <div class="dash-card">
            <div class="section-title"><span class="section-icon">📅</span> Upcoming Appointments</div>
            <div class="apt-list">
              <div class="apt-item">
                <div class="apt-icon">🩺</div>
                <div class="apt-info">
                  <div class="apt-name">Academic Advisor</div>
                  <div class="apt-type">Mental Health Check</div>
                </div>
                <div class="apt-time">
                  <div class="apt-date">Jan 15</div>
                  <div class="apt-hour">2:00 PM</div>
                </div>
              </div>
              <div class="apt-item" style="margin-top: 8px;">
                <div class="apt-icon" style="background-color: #f59e0b;">🏥</div>
                <div class="apt-info">
                  <div class="apt-name">Health Center</div>
                  <div class="apt-type">Wellness Check</div>
                </div>
                <div class="apt-time">
                  <div class="apt-date">Jan 28</div>
                  <div class="apt-hour">3:15 PM</div>
                </div>
              </div>
            </div>
          </div>
          
          <div class="quick-actions-grid">
            <button class="quick-action-btn" onclick="renderProfile()">
              <div class="quick-action-icon">👤</div>
              <div class="quick-action-text">Profile</div>
            </button>
            <button class="quick-action-btn" onclick="renderBookAppointment()">
              <div class="quick-action-icon">🗓️</div>
              <div class="quick-action-text">Book<br/>Appointment</div>
            </button>
            <button class="quick-action-btn" onclick="renderAppointments()">
              <div class="quick-action-icon">📋</div>
              <div class="quick-action-text">My<br/>Appointments</div>
            </button>
            <button class="quick-action-btn" onclick="renderChatbot()">
              <div class="quick-action-icon">🤖</div>
              <div class="quick-action-text">Chatbot</div>
            </button>
          </div>
          
        </div>
      </div>
      
      ${getBottomNavHtml('home')}
    </div>
  `;
}

// -----------------------------
// STUB NAVIGATIONS -> FULL UI implementations
// -----------------------------
window.openChatbotForMood = function(mood) {
  renderChatbot(mood);
}

function renderChatbot(mood = null) {
  app.innerHTML = `
    <div class="dashboard-screen" style="background:var(--bg-color);">
      <div class="top-nav" style="padding: 24px 24px 0 24px; border-bottom: 1px solid #dcfce7; padding-bottom: 16px; background-color: white; margin-bottom: 0;">
        <button class="back-btn" onclick="renderDashboard()">←</button>
        <div class="top-nav-title" style="color:var(--text-color); display:flex; flex-direction:column; align-items:center; line-height:1.2;">
          <div style="font-weight:800; display:flex; align-items:center; font-size:16px;">🌱 MindMate</div>
          <div style="font-size:10px; color:var(--primary); font-weight:600;">Online</div>
        </div>
        <div style="width:24px; color:#64748b; font-weight:bold;">⋮</div>
      </div>
      
      <div class="dash-scroll" style="padding: 24px; padding-bottom: 0;">
        
        <div class="chat-message">
          <div class="chat-avatar">🌱</div>
          <div class="chat-bubble">
            Hi, I'm MindMate 🫂. I'm here to support your wellness. What would you like to do today?
            <div class="chat-time">Just now</div>
          </div>
        </div>

        <div class="chat-quick-reply">
          <svg viewBox="0 0 24 24" fill="currentColor"><path d="M19 3h-1V1h-2v2H8V1H6v2H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H5V8h14v11z"/><path d="M16 10H8v2h8v-2zM12 14H8v2h4v-2z" fill="var(--primary)"/></svg>
          Book Appointment
        </div>
        <div class="chat-quick-reply">
          <svg viewBox="0 0 24 24" fill="currentColor"><path d="M4 6H2v14c0 1.1.9 2 2 2h14v-2H4V6zm16-4H8c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H8V4h12v12zm-3-4H9V9h8v5z"/></svg>
          Self-Help Resources
        </div>
        <div class="chat-quick-reply">
          <svg viewBox="0 0 24 24" fill="currentColor"><path d="M15 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm-9-2V7H4v3H1v2h3v3h2v-3h3v-2H6zm9 4c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/></svg>
          Talk to a Counselor
        </div>
        <div class="chat-quick-reply" onclick="alert('User requests daily tips')">
          <svg viewBox="0 0 24 24" fill="currentColor"><path d="M9 21c0 .5.4 1 1 1h4c.6 0 1-.5 1-1v-1H9v1zm3-19C8.1 2 5 5.1 5 9c0 2.4 1.2 4.5 3 5.7V17c0 .5.4 1 1 1h6c.6 0 1-.5 1-1v-2.3c1.8-1.3 3-3.4 3-5.7 0-3.9-3.1-7-7-7z"/></svg>
          Daily Wellness Tips
        </div>

        ${mood ? `
        <div class="chat-message" style="margin-top:24px;">
          <div class="chat-bubble user">
            I'm feeling ${mood} today. Do you have any suggestions?
            <div class="chat-time">Just now</div>
          </div>
        </div>
        <div class="chat-message">
          <div class="chat-avatar">🌱</div>
          <div class="chat-bubble">
            It's completely okay to feel ${mood}. I can offer some breathing exercises, or we can look into booking a chat with a counselor when you're ready.
            <div class="chat-time">Just now</div>
          </div>
        </div>
        ` : `
        <div class="chat-message" style="margin-top:24px;">
          <div class="chat-bubble user">
            I'd like some daily wellness tips please
            <div class="chat-time">2:34 PM</div>
          </div>
        </div>
        <div class="chat-message">
          <div class="chat-avatar">🌱</div>
          <div class="chat-bubble">
            Great choice! Here are some wellness tips for today:<br/><br/>
            💧 Drink 8 glasses of water<br/>
            🧘 Take 5 deep breaths<br/>
            ☀️ Get 10 minutes of sunlight<br/>
            <div class="chat-time">2:34 PM</div>
          </div>
        </div>
        `}

        <div style="flex:1;"></div>
      </div>
      
      <div class="chat-input-area">
        <div class="chat-input-box">
          <input type="text" placeholder="Type a message..." />
          <svg viewBox="0 0 24 24" style="width:20px;height:20px;color:#94a3b8;"><path d="M12 14c1.66 0 2.99-1.34 2.99-3L15 5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.3-3c0 3-2.54 5.1-5.3 5.1S6.7 14 6.7 11H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c3.28-.48 6-3.3 6-6.72h-1.7z" fill="currentColor"/></svg>
        </div>
        <button class="chat-send-btn">
          <svg viewBox="0 0 24 24" style="width:20px;height:20px;"><path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" fill="currentColor"/></svg>
        </button>
      </div>
    </div>
  `;
}

function renderAppointments() {
  app.innerHTML = `
    <div class="dashboard-screen" style="background:#f8fafc;">
      <div class="top-nav" style="padding: 24px; margin-bottom: 0; background-color: #ffffff;">
        <button class="back-btn" onclick="renderDashboard()">←</button>
        <div class="top-nav-title" style="text-align:center; font-size: 16px;">My Appointments</div>
        <div style="width:24px; color:var(--primary); font-size: 24px; font-weight: 300; display:flex; justify-content:center; align-items:center; cursor:pointer;" onclick="renderBookAppointment()">+</div>
      </div>
      
      <div class="dash-scroll" style="padding: 0 24px 24px 24px; background-color: #f8fafc;">
        <div class="segmented-control" style="margin-top: 16px;">
          <button class="segment-btn" onclick="renderBookAppointment()">Book Appointment</button>
          <button class="segment-btn active" onclick="renderAppointments()">My Appointments</button>
        </div>
        
        <div class="calendar-view">
          <div class="calendar-header">
            <div>January 2024</div>
            <div>
              <button class="calendar-nav-btn" style="margin-right: 8px;">‹</button>
              <button class="calendar-nav-btn">›</button>
            </div>
          </div>
          <div class="calendar-grid">
            <div class="calendar-day-header">Su</div><div class="calendar-day-header">Mo</div><div class="calendar-day-header">Tu</div><div class="calendar-day-header">We</div><div class="calendar-day-header">Th</div><div class="calendar-day-header">Fr</div><div class="calendar-day-header">Sa</div>
            
            <div class="calendar-day disabled">31</div><div class="calendar-day">1</div><div class="calendar-day">2</div><div class="calendar-day">3</div><div class="calendar-day">4</div><div class="calendar-day">5</div><div class="calendar-day">6</div>
            <div class="calendar-day">7</div><div class="calendar-day">8</div><div class="calendar-day">9</div><div class="calendar-day">10</div><div class="calendar-day">11</div><div class="calendar-day">12</div><div class="calendar-day">13</div>
            <div class="calendar-day">14</div><div class="calendar-day cal-highlight-upcoming">15</div><div class="calendar-day">16</div><div class="calendar-day">17</div><div class="calendar-day">18</div><div class="calendar-day">19</div><div class="calendar-day">20</div>
            <div class="calendar-day">21</div><div class="calendar-day cal-highlight-completed">22</div><div class="calendar-day">23</div><div class="calendar-day">24</div><div class="calendar-day">25</div><div class="calendar-day">26</div><div class="calendar-day">27</div>
            <div class="calendar-day cal-highlight-cancelled">28</div><div class="calendar-day">29</div><div class="calendar-day">30</div><div class="calendar-day">31</div><div class="calendar-day disabled">1</div><div class="calendar-day disabled">2</div><div class="calendar-day disabled">3</div>
          </div>
          
          <div class="calendar-legend">
            <div class="legend-item"><div class="legend-dot dot-upcoming"></div>Upcoming</div>
            <div class="legend-item"><div class="legend-dot dot-completed"></div>Completed</div>
            <div class="legend-item"><div class="legend-dot dot-cancelled"></div>Cancelled</div>
          </div>
        </div>

        <div class="booking-section-title" style="margin-bottom: 16px;">Scheduled Sessions</div>
        
        ${window.userAppointments.map(apt => `
          <div class="session-card">
            <div class="session-card-header">
              <div class="session-card-user">
                <img class="session-card-avatar" src="https://ui-avatars.com/api/?name=${encodeURIComponent(apt.counselor)}&background=e2e8f0" />
                <div>
                  <div class="session-card-name">${apt.counselor}</div>
                  <div class="session-card-role">${apt.type} Session</div>
                </div>
              </div>
              <div class="session-pill-upcoming">Upcoming</div>
            </div>
            
            <div class="session-details-row">
              <div class="session-detail-item">📅 ${apt.date}</div>
              <div class="session-detail-item">⏱️ ${apt.time}</div>
            </div>
            <div class="session-type-row">
              🎥 Video Call Session
            </div>
            
            <div class="session-card-actions">
              <button class="btn-session-primary" onclick="renderJoinSession()">Join Session</button>
              <button class="btn-session-secondary" onclick="renderReschedule()">Reschedule</button>
            </div>
          </div>
        `).join('')}
        
        <!-- Hardcoded from Screenshot -->
        <div class="session-card">
          <div class="session-card-header">
            <div class="session-card-user">
              <img class="session-card-avatar" src="https://ui-avatars.com/api/?name=Dan+Casimero&background=e2e8f0" />
              <div>
                <div class="session-card-name">Dan Casimero</div>
                <div class="session-card-role">Academic Advisor</div>
              </div>
            </div>
            <div class="session-pill-upcoming">Upcoming</div>
          </div>
          
          <div class="session-details-row">
            <div class="session-detail-item">📅 Jan 15, 2025</div>
            <div class="session-detail-item">⏱️ 2:00 PM</div>
          </div>
          <div class="session-type-row">
            🎥 Video Call Session
          </div>
          
          <div class="session-card-actions">
            <button class="btn-session-primary" onclick="renderJoinSession()">Join Session</button>
            <button class="btn-session-secondary" onclick="renderReschedule()">Reschedule</button>
          </div>
        </div>
        
        <div class="session-card">
          <div class="session-card-header">
            <div class="session-card-user">
              <img class="session-card-avatar" src="https://ui-avatars.com/api/?name=Dr.+Emily+Rodriguez&background=e2e8f0" />
              <div>
                <div class="session-card-name">Dr. Emily Rodriguez</div>
                <div class="session-card-role">Academic Advisor</div>
              </div>
            </div>
            <div class="session-pill-upcoming">Upcoming</div>
          </div>
          
          <div class="session-details-row">
            <div class="session-detail-item">📅 Jan 28, 2025</div>
            <div class="session-detail-item">⏱️ 3:15 PM</div>
          </div>
          <div class="session-type-row">
            📞 Phone Call Session
          </div>
          
          <div class="session-card-actions">
            <button class="btn-session-primary" onclick="renderReschedule()" style="background-color: var(--primary);">Reschedule</button>
            <button class="btn-session-secondary" onclick="alert('Contacting Dr. Emily Rodriguez...')">Contact</button>
          </div>
        </div>
        
        <div class="session-card">
          <div class="session-card-header">
            <div class="session-card-user">
              <img class="session-card-avatar" src="https://ui-avatars.com/api/?name=Jay+Borela&background=e2e8f0" />
              <div>
                <div class="session-card-name">JAY LEANDRO A. BORELA</div>
                <div class="session-card-role">Academic Advisor</div>
              </div>
            </div>
            <div class="session-pill-completed">Completed</div>
          </div>
          
          <div class="session-details-row">
            <div class="session-detail-item">📅 Jan 22, 2025</div>
            <div class="session-detail-item">⏱️ 10:30 AM</div>
          </div>
          <div class="session-type-row">
            📍 Room 205, Main Building
          </div>
          
          <div class="session-card-actions">
            <button class="btn-session-disabled">Completed</button>
            <button class="btn-session-secondary" onclick="renderBookAppointment()">Book Again</button>
          </div>
        </div>
        
        <!-- Support Card -->
        <div class="support-block">
          <div class="support-block-title">Need immediate support?</div>
          <div class="support-block-desc">Book an emergency session or access crisis resources</div>
          <div class="support-buttons">
            <button class="btn-support-emergency" onclick="alert('Booking Emergency Session...')">Emergency Session</button>
            <button class="btn-support-crisis" onclick="alert('Accessing Crisis Support...')">Crisis Support</button>
          </div>
        </div>
        
      </div>
      
      ${getBottomNavHtml('appointments')}
    </div>
  `;
}

function renderReschedule() {
  app.innerHTML = `
    <div class="dashboard-screen" style="background:#f8fafc;">
      <div class="top-nav" style="padding: 24px;">
        <button class="back-btn" onclick="renderAppointments()">←</button>
        <div class="top-nav-title" style="text-align:center; font-size: 16px;">Reschedule Session</div>
        <div style="width:24px;"></div>
      </div>
      <div class="dash-scroll" style="padding: 0 24px 24px 24px; text-align:center;">
        <div style="font-size: 64px; margin-bottom: 24px;">📅</div>
        <h2 style="font-size:20px; font-weight:800; color:var(--text-color); margin-bottom:12px;">Reschedule Your Session</h2>
        <p style="font-size:14px; color:#64748b; margin-bottom:32px;">Please select a new date and time for your appointment.</p>
        <button class="btn btn-accent" onclick="renderBookAppointment()">Pick a New Schedule</button>
      </div>
    </div>
  `;
}

function updateBookPreview() {
  const previewBox = document.getElementById('book-preview');
  const btn = document.getElementById('book-submit-btn');
  
  if (window.bookData.type && window.bookData.date && window.bookData.time) {
    const counselor = window.bookData.type === 'Counseling' ? 'Guidance Office' : window.bookData.type === 'Academic' ? 'Academic Advisor' : 'Health Center';
    previewBox.innerHTML = `You're booking <strong>${window.bookData.type}</strong> with ${counselor} on <strong>${window.bookData.date}, ${window.bookData.time}</strong>`;
    btn.disabled = false;
    btn.style.opacity = '1';
    btn.style.cursor = 'pointer';
  } else {
    previewBox.innerHTML = 'Please select appointment type, date, and time.';
    btn.disabled = true;
    btn.style.opacity = '0.5';
    btn.style.cursor = 'not-allowed';
  }
}

window.selectBookType = function(type) {
  window.bookData.type = type;
  document.querySelectorAll('.apt-type-card').forEach(el => el.classList.remove('selected'));
  document.getElementById('type-' + type.toLowerCase()).classList.add('selected');
  updateBookPreview();
};

window.selectBookDate = function(day, element) {
  window.bookData.date = 'Dec ' + day + ', 2025';
  document.querySelectorAll('.calendar-day').forEach(el => el.classList.remove('selected'));
  element.classList.add('selected');
  updateBookPreview();
};

window.selectBookTime = function(time, element) {
  window.bookData.time = time;
  document.querySelectorAll('.time-slot').forEach(el => el.classList.remove('selected'));
  element.classList.add('selected');
  updateBookPreview();
};

window.submitBooking = function() {
  if (!window.bookData.type || !window.bookData.date || !window.bookData.time) return;
  const counselor = window.bookData.type === 'Counseling' ? 'Guidance Office' : window.bookData.type === 'Academic' ? 'Academic Advisor' : 'Health Center';
  
  window.userAppointments.unshift({
    type: window.bookData.type,
    counselor: counselor,
    date: window.bookData.date,
    time: window.bookData.time,
    status: 'Upcoming'
  });
  
  renderAppointmentSuccess();
};

function renderBookAppointment() {
  // reset selection
  window.bookData = { type: '', date: '', time: '' };
  
  app.innerHTML = `
    <div class="dashboard-screen" style="background:#f8fafc;">
      <div class="top-nav" style="padding: 24px; margin-bottom: 0; background-color: #ffffff;">
        <button class="back-btn" onclick="renderDashboard()">←</button>
        <div class="top-nav-title" style="text-align:center; font-size: 16px;">Book Appointment</div>
        <div style="width:24px;"></div>
      </div>
      
      <div class="dash-scroll" style="padding: 0 24px 24px 24px; background-color: #f8fafc;">
        <div class="segmented-control" style="margin-top: 16px;">
          <button class="segment-btn active" onclick="renderBookAppointment()">Book Appointment</button>
          <button class="segment-btn" onclick="renderAppointments()">My Appointments</button>
        </div>
        
        <div class="booking-section-title">Select Appointment Type</div>
        
        <div class="apt-type-card" id="type-counseling" onclick="selectBookType('Counseling')">
          <div class="apt-type-icon" style="color:#16a34a; background:#dcfce7;">💭</div>
          <div class="apt-type-info">
            <div class="apt-type-title">Counseling</div>
            <div class="apt-type-desc">Mental health & guidance</div>
          </div>
          <div class="apt-type-radio"></div>
        </div>
        
        <div class="apt-type-card" id="type-academic" onclick="selectBookType('Academic')">
          <div class="apt-type-icon" style="color:#2563eb; background:#dbeafe;">🎓</div>
          <div class="apt-type-info">
            <div class="apt-type-title">Academic</div>
            <div class="apt-type-desc">Course planning & advice</div>
          </div>
          <div class="apt-type-radio"></div>
        </div>
        
        <div class="apt-type-card" id="type-health" onclick="selectBookType('Health')">
          <div class="apt-type-icon" style="color:#ef4444; background:#fee2e2;">⚕️</div>
          <div class="apt-type-info">
            <div class="apt-type-title">Health</div>
            <div class="apt-type-desc">Medical consultation</div>
          </div>
          <div class="apt-type-radio"></div>
        </div>
        
        <div class="booking-section-title">Choose Date</div>
        <div class="calendar-view">
          <div class="calendar-header">
            <button class="calendar-nav-btn">‹</button>
            <div>December 2025</div>
            <button class="calendar-nav-btn">›</button>
          </div>
          <div class="calendar-grid">
            <div class="calendar-day-header">S</div><div class="calendar-day-header">M</div><div class="calendar-day-header">T</div><div class="calendar-day-header">W</div><div class="calendar-day-header">T</div><div class="calendar-day-header">F</div><div class="calendar-day-header">S</div>
            
            <div class="calendar-day disabled">1</div><div class="calendar-day disabled">2</div><div class="calendar-day disabled">3</div><div class="calendar-day disabled">4</div><div class="calendar-day disabled">5</div><div class="calendar-day disabled">6</div><div class="calendar-day disabled">7</div>
            <div class="calendar-day disabled">8</div><div class="calendar-day disabled">9</div><div class="calendar-day disabled">10</div><div class="calendar-day disabled">11</div><div class="calendar-day disabled">12</div><div class="calendar-day disabled">13</div><div class="calendar-day disabled">14</div>
            <div class="calendar-day" onclick="selectBookDate('15', this)">15</div><div class="calendar-day" onclick="selectBookDate('16', this)">16</div><div class="calendar-day" onclick="selectBookDate('17', this)">17</div><div class="calendar-day" onclick="selectBookDate('18', this)">18</div><div class="calendar-day" onclick="selectBookDate('19', this)">19</div><div class="calendar-day" onclick="selectBookDate('20', this)">20</div><div class="calendar-day" onclick="selectBookDate('21', this)">21</div>
            <div class="calendar-day" onclick="selectBookDate('22', this)">22</div><div class="calendar-day" onclick="selectBookDate('23', this)">23</div><div class="calendar-day" onclick="selectBookDate('24', this)">24</div><div class="calendar-day" onclick="selectBookDate('25', this)">25</div><div class="calendar-day" onclick="selectBookDate('26', this)">26</div><div class="calendar-day" onclick="selectBookDate('27', this)">27</div><div class="calendar-day" onclick="selectBookDate('28', this)">28</div>
            <div class="calendar-day" onclick="selectBookDate('29', this)">29</div><div class="calendar-day" onclick="selectBookDate('30', this)">30</div><div class="calendar-day" onclick="selectBookDate('31', this)">31</div><div></div><div></div><div></div><div></div>
          </div>
        </div>
        
        <div class="booking-section-title">Available Times</div>
        <div class="time-slots">
          <div class="time-slot" onclick="selectBookTime('9:00 AM', this)">9:00 AM</div>
          <div class="time-slot" onclick="selectBookTime('10:30 AM', this)">10:30 AM</div>
          <div class="time-slot" onclick="selectBookTime('2:00 PM', this)">2:00 PM</div>
          <div class="time-slot" onclick="selectBookTime('3:30 PM', this)">3:30 PM</div>
        </div>
        
        <div class="appointment-preview">
          <div class="preview-icon">📅</div>
          <div class="preview-text">
            <div class="preview-title">Appointment Preview</div>
            <div class="preview-details" id="book-preview">Please select appointment type, date, and time.</div>
          </div>
        </div>
        
        <div class="info-note">
          <div class="info-note-icon">💡</div>
          <div>Appointments usually last 30-45 minutes.</div>
        </div>
        
        <button id="book-submit-btn" class="btn" style="margin-top:24px; opacity:0.5; cursor:not-allowed;" disabled onclick="submitBooking()">Request Appointment</button>

      </div>
    </div>
  `;
}

function renderAppointmentSuccess() {
  app.innerHTML = `
    <div class="dashboard-screen" style="background:#ffffff; justify-content: center; padding: 24px;">
      
      <div style="width: 120px; height: 120px; background-color: #0000FF; border-radius: 50%; display: flex; justify-content: center; align-items: center; margin: 0 auto 32px auto; box-shadow: 0 10px 25px rgba(0,0,255,0.3);">
        <svg fill="none" stroke="white" stroke-width="3" viewBox="0 0 24 24" style="width:60px; height:60px;"><polyline points="20 6 9 17 4 12"></polyline></svg>
      </div>
      
      <h2 style="text-align:center; font-size:24px; font-weight:800; color:var(--text-color); margin-bottom:16px;">Your Request Has Been Created!</h2>
      <p style="text-align:center; font-size:14px; color:#64748b; margin-bottom:32px; line-height:1.5;">Your appointment is confirmed.<br/>We'll be here to support you every step of the way.</p>
      
      <div class="pagination" style="justify-content:center; margin-bottom:40px;">
        <div class="dot active" style="background-color: #94a3b8; transform:scale(1)"></div>
        <div class="dot active" style="background-color: #64748b; transform:scale(1)"></div>
        <div class="dot active" style="background-color: #013237; transform:scale(1.2)"></div>
      </div>
      
      <div style="width: 100%; display: flex; flex-direction: column; gap: 16px;">
        <button class="btn" style="background-color:#4CA771;" onclick="renderBookAppointment()">Make Another Request</button>
        <button class="btn btn-accent" onclick="renderAppointments()">View Appointment</button>
      </div>
      
    </div>
  `;
}

function renderJoinSession() {
  app.innerHTML = `
    <div class="dashboard-screen" style="background:#f8fafc;">
      <div class="top-nav" style="padding: 24px; background: #ffffff;">
        <button class="back-btn" onclick="renderAppointments()">←</button>
        <div class="top-nav-title" style="text-align:center; font-size: 16px;">Join Session</div>
        <div style="width:24px;"></div>
      </div>
      <div class="dash-scroll" style="padding: 0 24px 24px 24px;">
        <div class="session-card" style="margin-top:24px;">
          <div class="session-card-header" style="margin-bottom:0;">
            <div class="session-card-user">
              <img class="session-card-avatar" src="https://ui-avatars.com/api/?name=Dan+Casimero&background=e2e8f0" />
              <div>
                <div class="session-card-name">Dan Casimero</div>
                <div class="session-card-role">Academic Advisor</div>
              </div>
            </div>
          </div>
          <div class="session-details-row" style="margin-top:16px;">
            <div class="session-detail-item">📅 Jan 15, 2025 • 2:00 PM</div>
          </div>
          <div class="session-type-row" style="margin-bottom:0;">
            🎥 Video Call Session
          </div>
        </div>
        
        <div class="countdown-wrapper">
          <div class="countdown-circle">
            <div class="countdown-time">05:25</div>
            <div class="countdown-label">minutes</div>
          </div>
          <div style="font-size:13px; font-weight:700; color:var(--text-color);">Session starts in</div>
        </div>
        
        <div style="display:flex; flex-direction:column; gap:12px; margin-top: auto;">
          <button class="btn btn-accent" onclick="renderLiveSession()">Join Now</button>
          <button class="btn" style="background-color:#ef4444;" onclick="renderReschedule()">Reschedule Session</button>
        </div>
      </div>
    </div>
  `;
}

function renderLiveSession() {
  app.innerHTML = `
    <div class="live-session-container">
      <img src="https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=800&q=80" class="live-video-bg" />
      <img src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80" class="live-my-video" />
      
      <div class="live-top-bar">
        <button class="back-btn" style="color:white; z-index:20;" onclick="renderJoinSession()">←</button>
        <div style="font-size: 16px; font-weight:700; z-index:20;">Live Session</div>
        <div style="font-size: 14px; font-weight:700; color:#ef4444; cursor:pointer; z-index:20;" onclick="renderAfterSession()">Leave</div>
      </div>
      
      <div class="live-info-badge">
        <div style="font-size:14px; font-weight:700; margin-bottom:2px;">Dan Casimero</div>
        <div style="font-size:11px; opacity:0.8; margin-bottom:4px;">Academic Advisor</div>
        <div style="font-size:10px; color:#4ade80;">● Video Call Ongoing</div>
      </div>
      
      <div class="live-controls-bar">
        <div class="live-control-btn">🎤</div>
        <div class="live-control-btn">📷</div>
        <div class="live-control-btn end-call" onclick="renderAfterSession()">
          <svg fill="white" viewBox="0 0 24 24" width="24" height="24"><path d="M12 9c-1.6 0-3.15.25-4.6.72v3.1c0 .39-.23.74-.56.9-.98.49-1.87 1.12-2.66 1.85-.18.18-.43.28-.7.28-.28 0-.53-.11-.71-.29L.29 13.08c-.18-.17-.29-.42-.29-.7 0-.28.11-.53.29-.71C3.34 8.78 7.46 7 12 7s8.66 1.78 11.71 4.67c.18.18.29.43.29.71 0 .28-.11.53-.29.71l-2.48 2.48c-.18.18-.43.29-.71.29-.27 0-.52-.11-.7-.28-.79-.74-1.69-1.36-2.67-1.85-.33-.16-.56-.5-.56-.9v-3.1C15.15 9.25 13.6 9 12 9z"/></svg>
        </div>
        <div class="live-control-btn">💬</div>
        <div class="live-control-btn">🔄</div>
      </div>
    </div>
  `;
}

function renderAfterSession() {
  app.innerHTML = `
    <div class="dashboard-screen" style="background:#f8fafc;">
      <div class="top-nav" style="padding: 24px; background: #ffffff;">
        <div style="width:24px;"></div>
        <div class="top-nav-title" style="text-align:center; font-size: 16px;">After Session</div>
        <div style="width:24px;"></div>
      </div>
      
      <div class="dash-scroll" style="padding: 24px; text-align:center;">
        <div style="width:80px; height:80px; background:#16a34a; border-radius:50%; display:flex; justify-content:center; align-items:center; margin: 0 auto 24px auto;">
          <svg fill="none" stroke="white" stroke-width="3" viewBox="0 0 24 24" style="width:40px; height:40px;"><polyline points="20 6 9 17 4 12"></polyline></svg>
        </div>
        
        <h2 style="font-size:20px; font-weight:800; color:var(--text-color); margin-bottom:12px;">Your Session is Completed!</h2>
        <p style="font-size:13px; color:#64748b; margin-bottom:32px; line-height:1.5;">Thank you for attending your session with Dan Casimero. We hope it was helpful.</p>
        
        <div class="session-card" style="text-align:left; margin-bottom:40px;">
          <div class="session-card-header" style="margin-bottom:16px;">
            <div class="session-card-user">
              <img class="session-card-avatar" src="https://ui-avatars.com/api/?name=Dan+Casimero&background=e2e8f0" />
              <div>
                <div class="session-card-name">Dan Casimero</div>
                <div class="session-card-role">Academic Advisor</div>
              </div>
            </div>
          </div>
          <div style="font-size:11px; color:#64748b; display:flex; flex-direction:column; gap:8px;">
            <div>🎥 Video Call</div>
            <div>📅 Jan 15, 2025 - 2:00 PM</div>
            <div>⏱️ 45 minutes</div>
          </div>
        </div>
        
        <div style="display:flex; flex-direction:column; gap:16px;">
          <button class="btn btn-accent" onclick="renderAppointments()">Back to Appointments</button>
          <button class="btn" style="background-color:#ef4444;" onclick="renderFeedback()">⭐ Give Feedback</button>
          <div style="font-size:12px; font-weight:700; color:#94a3b8; cursor:pointer; margin-top:8px;" onclick="renderAppointments()">Skip for Now</div>
        </div>
      </div>
    </div>
  `;
}

function renderFeedback() {
  app.innerHTML = `
    <div class="dashboard-screen" style="background:#ffffff;">
      <div class="top-nav" style="padding: 24px;">
        <button class="back-btn" onclick="renderAfterSession()">←</button>
        <div class="top-nav-title" style="text-align:center; font-size: 16px;">Session Feedback</div>
        <div style="width:24px;"></div>
      </div>
      
      <div class="dash-scroll" style="padding: 0 24px 24px 24px; text-align:center;">
        <div style="width:64px; height:64px; background:#eff6ff; border-radius:50%; display:flex; justify-content:center; align-items:center; margin: 24px auto;">
          <div style="font-size:24px; color:#3b82f6;">💬</div>
        </div>
        
        <h2 style="font-size:18px; font-weight:800; color:var(--text-color); margin-bottom:12px; padding:0 24px;">How was your session with Dan Casimero?</h2>
        <p style="font-size:12px; color:#64748b; margin-bottom:32px; padding:0 16px;">Your feedback helps us improve our services and provide better support.</p>
        
        <div class="feedback-star-row">
          <div class="star-icon active" onclick="this.classList.toggle('active')">★</div>
          <div class="star-icon active" onclick="this.classList.toggle('active')">★</div>
          <div class="star-icon active" onclick="this.classList.toggle('active')">★</div>
          <div class="star-icon active" onclick="this.classList.toggle('active')">★</div>
          <div class="star-icon" onclick="this.classList.toggle('active')">★</div>
        </div>
        <div class="feedback-labels">
          <span>Poor</span><span>Fair</span><span>Good</span><span>Very Good</span><span>Excellent</span>
        </div>
        
        <div style="text-align:left; font-size:12px; font-weight:700; margin-bottom:8px; color:#475569;">Additional Comments (optional)</div>
        <textarea class="feedback-textarea" placeholder="Share your thoughts or suggestions here..."></textarea>
        
        <button class="btn" style="background-color:#ef4444;" onclick="renderThankYouFeedback()">Submit Feedback</button>
      </div>
    </div>
  `;
}

function renderThankYouFeedback() {
  app.innerHTML = `
    <div class="dashboard-screen" style="background:#f8fafc;">
      <div class="dash-scroll" style="padding: 40px 24px 24px 24px; text-align:center;">
        <div style="width:80px; height:80px; background:#16a34a; border-radius:50%; display:flex; justify-content:center; align-items:center; margin: 0 auto 24px auto;">
          <svg fill="none" stroke="white" stroke-width="3" viewBox="0 0 24 24" style="width:40px; height:40px;"><polyline points="20 6 9 17 4 12"></polyline></svg>
        </div>
        
        <h2 style="font-size:20px; font-weight:800; color:var(--text-color); margin-bottom:12px;">Thank you for your feedback!</h2>
        <p style="font-size:13px; color:#64748b; margin-bottom:32px; line-height:1.5;">Your response has been recorded and will help us improve our support services.</p>
        
        <div class="session-card" style="text-align:left; margin-bottom:40px;">
          <div class="session-card-header" style="margin-bottom:16px;">
            <div class="session-card-user">
              <img class="session-card-avatar" src="https://ui-avatars.com/api/?name=Dan+Casimero&background=e2e8f0" />
              <div>
                <div class="session-card-name">Dan Casimero</div>
                <div class="session-card-role">Academic Advisor</div>
              </div>
            </div>
          </div>
          <div style="font-size:11px; color:#64748b; display:grid; grid-template-columns: 80px 1fr; gap:8px;">
            <div>Date:</div><div style="font-weight:700; color:var(--text-color); text-align:right;">Jan 15, 2025</div>
            <div>Type:</div><div style="font-weight:700; color:var(--text-color); text-align:right;">Academic Support</div>
            <div>Duration:</div><div style="font-weight:700; color:var(--text-color); text-align:right;">45 minutes</div>
          </div>
        </div>
        
        <button class="btn" style="background-color:#ef4444;" onclick="renderAppointments()">Back to Appointments</button>
      </div>
      
      <div class="snackbar-success">
        <div style="display:flex; align-items:center; gap:8px;">
          <div style="color:#4ade80;">✓</div> Feedback submitted successfully
        </div>
        <div style="cursor:pointer;" onclick="this.parentElement.style.display='none'">✕</div>
      </div>
    </div>
  `;
}

function renderProfile() {
  app.innerHTML = `
    <div class="dashboard-screen" style="background:#f8fafc; padding:0;">
      <div class="profile-hero">
        <div style="width:100%; display:flex; justify-content:space-between; align-items:center; margin-bottom:16px;">
          <button class="back-btn" style="color:#fff;" onclick="renderDashboard()">←</button>
          <div class="dash-menu" onclick="renderSettings()">☰</div>
        </div>
        <div style="width:100%; text-align:left; font-size:18px; font-weight:700; margin-bottom:24px;">My Profile</div>
        
        <div class="hero-avatar">
          <img src="https://ui-avatars.com/api/?name=${encodeURIComponent(signupData.fullName || 'Fris Lim')}&background=16A34A&color=fff&size=128" />
          <div class="cam-btn">📷</div>
        </div>
        
        <div class="progress-container-dark">
          <div class="progress-fill-white"></div>
        </div>
        <div class="progress-text">Profile 80% Complete</div>
      </div>
      
      <div class="dash-scroll" style="padding: 24px; position:relative; background-color: #ffffff;">
        
        <div class="profile-field-card">
          <div style="flex:1;">
            <div class="profile-field-label">Full Name</div>
            <div class="profile-field-value">${signupData.fullName || 'Fris Lim'}</div>
          </div>
          <div class="profile-field-icon">👤</div>
        </div>

        <div class="profile-field-card">
          <div style="flex:1;">
            <div class="profile-field-label">Student ID</div>
            <div class="profile-field-value">${signupData.studentId || '10-24302'}</div>
          </div>
          <div class="profile-field-icon">🪪</div>
        </div>

        <div class="profile-field-card">
          <div style="flex:1;">
            <div class="profile-field-label">Password</div>
            <div class="profile-field-value">••••••••••</div>
          </div>
          <div class="profile-field-icon">🛡️</div>
        </div>

        <div class="profile-field-card">
          <div style="flex:1;">
            <div class="profile-field-label">Year Level & Course</div>
            <div class="profile-field-value">${signupData.yearLevel || '3rd Year'} - ${signupData.course || 'computer science'}</div>
          </div>
          <div class="profile-field-icon">🎓</div>
        </div>

        <div class="profile-field-card">
          <div style="flex:1;">
            <div class="profile-field-label">Email Address</div>
            <div class="profile-field-value">${signupData.email || 'frisnino.lim@unc.edu.ph'}</div>
          </div>
          <div class="profile-field-icon">✉️</div>
        </div>

        <button onclick="renderEditProfile()" style="position:absolute; bottom:30%; left:50%; transform:translateX(-50%); background:#0000ee; color:white; border:none; padding:12px 24px; border-radius:30px; font-weight:700; box-shadow:0 4px 15px rgba(0,0,238,0.3); display:flex; align-items:center; cursor:pointer;">
          <span style="margin-right:8px;">✎</span> Edit Profile
        </button>

      </div>
      
      ${getBottomNavHtml('profile')}
    </div>
  `;
}

function makeEditable(elementId, fieldKey, type = 'text') {
  const container = document.getElementById(elementId);
  const currentValue = signupData[fieldKey] || '';
  
  container.innerHTML = `<input type="${type}" id="input_${fieldKey}" class="profile-field-input" value="${currentValue}" autofocus />`;
  
  const btn = document.getElementById(`btn_${fieldKey}`);
  btn.innerText = "Done";
  btn.onclick = () => saveInlineEdit(elementId, fieldKey, btn);
}

function saveInlineEdit(elementId, fieldKey, btn) {
  const inputEl = document.getElementById(`input_${fieldKey}`);
  const newValue = inputEl.value;
  signupData[fieldKey] = newValue;
  
  const container = document.getElementById(elementId);
  if (fieldKey === 'password') {
    container.innerHTML = "••••••••••";
  } else {
    container.innerHTML = newValue || "Not set";
  }
  
  btn.innerText = "Edit";
  btn.onclick = () => makeEditable(elementId, fieldKey, fieldKey === 'password' ? 'password' : 'text');
}

function renderEditProfile() {
  app.innerHTML = `
    <div class="dashboard-screen" style="background:#f8fafc; padding:0;">
      <div class="profile-hero">
        <div style="width:100%; display:flex; justify-content:space-between; align-items:center; margin-bottom:16px;">
          <button class="back-btn" style="color:#fff;" onclick="renderProfile()">←</button>
          <div class="dash-menu" onclick="renderSettings()">☰</div>
        </div>
        <div style="width:100%; text-align:left; font-size:18px; font-weight:700; margin-bottom:24px;">Edit Profile</div>
        
        <div class="hero-avatar">
          <img src="https://ui-avatars.com/api/?name=${encodeURIComponent(signupData.fullName || 'Fris Lim')}&background=16A34A&color=fff&size=128" />
          <div class="cam-btn">📷</div>
        </div>
        
        <div class="progress-container-dark">
          <div class="progress-fill-white"></div>
        </div>
        <div class="progress-text">Profile 80% Complete</div>
      </div>
      
      <div class="dash-scroll" style="padding: 24px; position:relative; background-color: #ffffff;">
        
        <div class="profile-field-card">
          <div style="flex:1;">
            <div class="profile-field-label">Full Name</div>
            <div class="profile-field-value" id="val_fullName">${signupData.fullName || 'Fris Lim'}</div>
          </div>
          <button id="btn_fullName" class="profile-field-edit-btn" onclick="makeEditable('val_fullName', 'fullName', 'text')">Edit</button>
        </div>

        <div class="profile-field-card">
          <div style="flex:1;">
            <div class="profile-field-label">Student ID</div>
            <div class="profile-field-value" id="val_studentId">${signupData.studentId || '10-24302'}</div>
          </div>
          <button id="btn_studentId" class="profile-field-edit-btn" onclick="makeEditable('val_studentId', 'studentId', 'text')">Edit</button>
        </div>

        <div class="profile-field-card">
          <div style="flex:1;">
            <div class="profile-field-label">Password</div>
            <div class="profile-field-value" id="val_password">••••••••••</div>
          </div>
          <button id="btn_password" class="profile-field-edit-btn" onclick="makeEditable('val_password', 'password', 'password')">Edit</button>
        </div>

        <div class="profile-field-card">
          <div style="flex:1;">
            <div class="profile-field-label">Year Level & Course</div>
            <div class="profile-field-value" id="val_combined">${signupData.yearLevel || '3rd Year'} - ${signupData.course || 'computer science'}</div>
          </div>
          <button class="profile-field-edit-btn" onclick="alert('Please update via settings to change structured year/course data.')">Edit</button>
        </div>

        <div class="profile-field-card">
          <div style="flex:1;">
            <div class="profile-field-label">Email Address</div>
            <div class="profile-field-value" id="val_email">${signupData.email || 'frisnino.lim@unc.edu.ph'}</div>
          </div>
          <button id="btn_email" class="profile-field-edit-btn" onclick="makeEditable('val_email', 'email', 'email')">Edit</button>
        </div>

        <button onclick="saveProfileChanges()" class="btn btn-login" style="margin-top:24px;">Save Changes</button>

      </div>
      ${getBottomNavHtml('profile')}
    </div>
  `;
}

function saveProfileChanges() {
  alert("Profile updated successfully!");
  renderProfile();
}

function renderSettings() {
  app.innerHTML = `
    <div class="dashboard-screen" style="background:#f8fafc;">
      <div class="top-nav" style="padding: 24px; margin-bottom: 0;">
        <button class="back-btn" onclick="renderDashboard()">←</button>
        <div class="top-nav-title" style="text-align:center; font-size: 18px;">Settings</div>
        <div style="width:24px;"></div>
      </div>
      
      <div class="dash-scroll" style="padding: 0 24px 24px 24px;">
        
        <div class="settings-profile">
          <img class="settings-profile-img" src="https://ui-avatars.com/api/?name=Fris+Lim&background=16A34A&color=fff&size=128" />
          <div class="settings-profile-info">
            <div class="settings-profile-name">${signupData.fullName || 'Fris Lim'}</div>
            <div class="settings-profile-email">${signupData.email || 'frisnino.lim@unc.edu.ph'}</div>
          </div>
        </div>

        <div class="settings-menu-group">
          <div class="settings-menu-item" onclick="alert('Navigating to Notifications')">
            <div class="settings-menu-icon" style="color: #3b82f6;">🔔</div>
            <div class="settings-menu-label">Notifications</div>
            <div class="settings-menu-arrow">›</div>
          </div>
          <div class="settings-menu-item" onclick="alert('Navigating to Privacy')">
            <div class="settings-menu-icon" style="color: #10b981;">🛡️</div>
            <div class="settings-menu-label">Privacy</div>
            <div class="settings-menu-arrow">›</div>
          </div>
          <div class="settings-menu-item" onclick="alert('Navigating to Account')">
            <div class="settings-menu-icon" style="color: #8b5cf6;">👤</div>
            <div class="settings-menu-label">Account</div>
            <div class="settings-menu-arrow">›</div>
          </div>
          <div class="settings-menu-item" onclick="alert('Navigating to Appearance')">
            <div class="settings-menu-icon" style="color: #f59e0b;">🎨</div>
            <div class="settings-menu-label">Appearance</div>
            <div class="settings-menu-arrow">›</div>
          </div>
          <div class="settings-menu-item" onclick="alert('Navigating to Language')">
            <div class="settings-menu-icon" style="color: #ef4444;">🌐</div>
            <div class="settings-menu-label">Language</div>
            <div class="settings-menu-arrow">›</div>
          </div>
          
          <div class="settings-menu-item sign-out" onclick="renderLogin()">
            <div class="settings-menu-icon" style="color: #64748b;">🚪</div>
            <div class="settings-menu-label">Sign Out</div>
            <div class="settings-menu-arrow">›</div>
          </div>
        </div>

      </div>
    </div>
  `;
}

render();
setTimeout(() => {
  document.querySelectorAll('.screen')[0].classList.add('active');
}, 50);
