import { Link } from 'react-router-dom'
import { Icon } from '../hr-dashboard/Icon'
import { ProfileTabs } from './ProfileTabs'
// Core HR tokens, buttons and cards.
import '../hr-dashboard/dashboard.css'
import './profile.css'

export default function EmployeeProfileTemplate() {
  return (
    <div className="chr-hub epf">
      <div className="chr-content">
        <header className="chr-page-heading">
          <div>
            <h1>Employee Profile</h1>
            <nav aria-label="Breadcrumb">
              <ol className="epf-breadcrumb">
                <li><Link to="/employees">Employees</Link></li>
                <li aria-current="page">Employee Profile</li>
              </ol>
            </nav>
          </div>
          <Link className="epf-back" to="/employees"><Icon name="arrow-left" size={16} />Back to List</Link>
        </header>
        <ProfileTabs />
      </div>
    </div>
  )
}
