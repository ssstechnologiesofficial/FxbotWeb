
export default function InvestmentPackages() {
  const packages = [
    {
      name: "FS Income (FixSix)",
      badge: "10% Monthly",
      color: "gold",
      details: {
        minimum: "$100",
        return: "10% Monthly until 2x",
        duration: "20 months",
        payout: "Monthly"
      },
      description: "Earn a fixed 10% monthly return on your invested capital for 20 months until your withdrawable interest reaches 2x. Backed by company reserves and trading profits.",
      buttonClass: "btn btn-primary gradient-gold"
    },
    {
      name: "SmartLine Income",
      badge: "7 Levels",
      color: "blue-custom",
      levels: [
        { level: 1, percentage: "1.5%", requiredDirects: 1 },
        { level: 2, percentage: "1%", requiredDirects: 2 },
        { level: 3, percentage: "0.75%", requiredDirects: 3 },
        { level: 4, percentage: "0.50%", requiredDirects: 4 },
        { level: 5, percentage: "0.25%", requiredDirects: 5 },
        { level: 6, percentage: "0.25%", requiredDirects: 5 },
        { level: 7, percentage: "0.25%", requiredDirects: 5 }
      ],
      description: "We offer a 7-Level Affiliate Income Distribution Plan to reward partners for expanding our investor community. Affiliates earn commissions based on the investments made by their direct and indirect referrals across 7 levels.",
      buttonClass: "btn btn-primary"
    },
    {
      name: "DRI Income",
      badge: "6% Direct",
      color: "green-400",
      details: {
        commission: "6% Direct Referral",
        frequency: "Every Investment",
        cap: "Unlimited"
      },
      example: "$1,000 referral = $60 commission",
      description: "Earn 6% commission on every investment made by your direct referrals. Commission credited for each new investment, no limit on referrals.",
      buttonClass: "btn btn-primary"
    }
  ];

  return (
    <section id="packages" className="section">
      <div className="container">
        <div className="text-center mb-12">
          <h2 className="text-4xl font-bold mb-4">Investment <span className="text-gold">Packages</span></h2>
          <p className="text-xl text-secondary">Diversified Forex investment plans tailored to different risk profiles</p>
        </div>
        
        {/* Package Grid */}
        <div className="grid grid-cols-1 gap-8 mb-16 package-grid">
          {packages.map((pkg, index) => (
            <div 
              key={index}
              className="package-card animate-fadeIn"
              style={{ 
                animationDelay: `${index * 0.1}s`,
                borderColor: pkg.color === 'gold' ? 'rgba(255, 215, 0, 0.2)' : 
                            pkg.color === 'blue-custom' ? 'rgba(59, 130, 246, 0.2)' :
                            'rgba(34, 197, 94, 0.2)'
              }}
            >
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-2xl font-bold" style={{
                  color: pkg.color === 'gold' ? 'var(--primary-gold)' : 
                        pkg.color === 'blue-custom' ? '#3b82f6' :
                        '#22c55e'
                }}>{pkg.name}</h3>
                <span className="px-3 py-1 rounded-full text-sm font-semibold" style={{
                  backgroundColor: pkg.color === 'gold' ? 'rgba(255, 215, 0, 0.1)' : 
                                  pkg.color === 'blue-custom' ? 'rgba(59, 130, 246, 0.1)' :
                                  'rgba(34, 197, 94, 0.1)',
                  color: pkg.color === 'gold' ? 'var(--primary-gold)' : 
                        pkg.color === 'blue-custom' ? '#3b82f6' :
                        '#22c55e'
                }}>
                  {pkg.badge}
                </span>
              </div>
              
              <div className="package-details mb-6" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {pkg.details && Object.entries(pkg.details).map(([key, value]) => (
                  <div key={key} className="flex justify-between">
                    <span className="text-secondary capitalize">{key.replace(/([A-Z])/g, ' $1')}:</span>
                    <span className="font-semibold" style={{
                      color: key === 'return' && pkg.color === 'gold' ? 'var(--primary-gold)' : 'inherit'
                    }}>{value}</span>
                  </div>
                ))}
                
                {pkg.levels && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '1fr 1fr 1fr',
                        paddingBottom: '0.5rem',
                        borderBottom: '1px solid rgba(59, 130, 246, 0.2)',
                        fontSize: '0.75rem',
                        fontWeight: '600',
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em'
                      }}
                    >
                      <span className="text-secondary">Level</span>
                      <span className="text-secondary" style={{ textAlign: 'center' }}>Income (%)</span>
                      <span className="text-secondary" style={{ textAlign: 'right' }}>Directs</span>
                    </div>
                    {pkg.levels.map((level) => (
                      <div
                        key={level.level}
                        style={{
                          display: 'grid',
                          gridTemplateColumns: '1fr 1fr 1fr',
                          alignItems: 'center',
                          fontSize: '0.9375rem'
                        }}
                      >
                        <span className="text-secondary">Level {level.level}</span>
                        <span
                          className="font-semibold"
                          style={{
                            textAlign: 'center',
                            color: level.level === 1 && pkg.color === 'blue-custom' ? '#3b82f6' : 'inherit'
                          }}
                        >
                          {level.percentage}
                        </span>
                        <span className="font-semibold" style={{ textAlign: 'right' }}>
                          {level.requiredDirects}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
                
                {pkg.example && (
                  <div className="p-3 rounded" style={{
                    backgroundColor: pkg.color === 'green-400' ? 'rgba(34, 197, 94, 0.1)' : 'rgba(255, 255, 255, 0.05)'
                  }}>
                    <div className="text-sm text-secondary">Example:</div>
                    <div className="font-semibold" style={{
                      color: pkg.color === 'green-400' ? '#22c55e' : 'var(--primary-gold)'
                    }}>{pkg.example}</div>
                  </div>
                )}
              </div>
              
              <p className="text-secondary mb-6">{pkg.description}</p>
              
              <button className="btn w-full font-semibold choose-plan-btn" style={{
                background: pkg.color === 'gold' ? 'linear-gradient(135deg, #ffd700, #ffa000)' :
                           pkg.color === 'blue-custom' ? 'linear-gradient(135deg, #3b82f6, #1d4ed8)' :
                           'linear-gradient(135deg, #22c55e, #16a34a)',
                color: pkg.color === 'gold' ? '#000' : 'white',
                border: 'none',
                padding: '0.75rem 1.5rem',
                borderRadius: '0.5rem',
                cursor: 'pointer',
                transition: 'all 0.2s ease'
              }}>
                Choose Plan
              </button>
            </div>
          ))}
        </div>

        {/* Re-Top-Up Rule Note */}
        <div className="card p-6 mb-8" style={{ borderColor: 'rgba(255, 215, 0, 0.2)' }}>
          <h3 className="text-xl font-bold text-gold mb-4">Important Notice</h3>
          <div className="notice-content text-secondary" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <p><strong>Re-Top-Up Rule:</strong> When a user's investment package reaches 2x returns (full payout completed), they must re-top-up their account with a minimum of $100 to continue receiving future ROI payouts and stay eligible for referral rewards.</p>
            <p><strong>Lock Period:</strong> All packages are locked for a minimum of 6 months to ensure optimal trading strategies.</p>
          </div>
        </div>

      </div>
    </section>
  );
}
