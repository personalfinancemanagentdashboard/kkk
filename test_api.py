#!/usr/bin/env python3
"""
Comprehensive API Test Suite for SmartFinance.AI
Tests all core features: Demo Login, Transactions, Budgets, Goals, and Bills
"""

import requests
import json
from datetime import date, timedelta
from decimal import Decimal

BASE_URL = "http://localhost:5000"
session = requests.Session()

def print_test_header(test_name):
    print(f"\n{'='*80}")
    print(f"TEST: {test_name}")
    print(f"{'='*80}")

def print_result(success, message, details=None):
    status = "✅ PASS" if success else "❌ FAIL"
    print(f"{status}: {message}")
    if details:
        print(f"Details: {json.dumps(details, indent=2, default=str)}")

def test_demo_login():
    print_test_header("Demo Login")
    try:
        response = session.post(f"{BASE_URL}/api/demo-login")
        success = response.status_code == 200
        data = response.json() if response.status_code == 200 else {}
        
        print_result(
            success,
            f"Demo login endpoint - Status: {response.status_code}",
            data
        )
        
        # Check if session cookie is set
        cookies = session.cookies.get_dict()
        has_session = 'session' in cookies
        print_result(
            has_session,
            f"Session cookie set: {has_session}",
            {"cookies": list(cookies.keys())}
        )
        
        # Verify authentication by fetching user info
        user_response = session.get(f"{BASE_URL}/api/auth/user")
        user_success = user_response.status_code == 200
        user_data = user_response.json() if user_success else {}
        
        print_result(
            user_success,
            f"User authentication verified - Status: {user_response.status_code}",
            user_data
        )
        
        return success and has_session and user_success
    except Exception as e:
        print_result(False, f"Demo login failed with error: {str(e)}")
        return False

def test_transaction_with_description():
    print_test_header("Create Transaction WITH Description")
    try:
        transaction_data = {
            "title": "Coffee at Starbucks",
            "amount": 4.50,
            "category": "Food & Dining",
            "type": "expense",
            "date": str(date.today())
        }
        
        response = session.post(f"{BASE_URL}/api/transactions", json=transaction_data)
        success = response.status_code == 200
        data = response.json() if success else {}
        
        # Verify the title is preserved
        title_correct = data.get('title') == "Coffee at Starbucks"
        
        print_result(
            success and title_correct,
            f"Create transaction with description - Status: {response.status_code}, Title preserved: {title_correct}",
            data
        )
        
        return data.get('id') if success else None
    except Exception as e:
        print_result(False, f"Failed with error: {str(e)}")
        return None

def test_transaction_without_description():
    print_test_header("Create Transaction WITHOUT Description")
    try:
        transaction_data = {
            "title": "",  # Empty title
            "amount": 50.00,
            "category": "Transportation",
            "type": "expense",
            "date": str(date.today())
        }
        
        response = session.post(f"{BASE_URL}/api/transactions", json=transaction_data)
        success = response.status_code == 200
        data = response.json() if success else {}
        
        # Verify auto-generated title format: "{Category} {Type}"
        expected_title = "Transportation Expense"
        title_correct = data.get('title') == expected_title
        
        print_result(
            success and title_correct,
            f"Auto-generated title - Status: {response.status_code}, Title: '{data.get('title')}' (Expected: '{expected_title}')",
            data
        )
        
        return data.get('id') if success else None
    except Exception as e:
        print_result(False, f"Failed with error: {str(e)}")
        return None

def test_update_transaction_clear_description(transaction_id):
    print_test_header("Update Transaction - Clear Description")
    try:
        update_data = {
            "title": "",  # Clear the title
            "category": "Shopping",
            "type": "expense"
        }
        
        response = session.patch(f"{BASE_URL}/api/transactions/{transaction_id}", json=update_data)
        success = response.status_code == 200
        data = response.json() if success else {}
        
        # Verify new auto-generated title
        expected_title = "Shopping Expense"
        title_correct = data.get('title') == expected_title
        
        print_result(
            success and title_correct,
            f"Updated with cleared title - Status: {response.status_code}, New Title: '{data.get('title')}' (Expected: '{expected_title}')",
            data
        )
        
        return success
    except Exception as e:
        print_result(False, f"Failed with error: {str(e)}")
        return False

def test_delete_transaction(transaction_id):
    print_test_header("Delete Transaction")
    try:
        response = session.delete(f"{BASE_URL}/api/transactions/{transaction_id}")
        success = response.status_code == 200
        
        print_result(
            success,
            f"Delete transaction - Status: {response.status_code}",
            response.json() if success else {}
        )
        
        # Verify deletion
        verify_response = session.get(f"{BASE_URL}/api/transactions/detail/{transaction_id}")
        deleted = verify_response.status_code == 404
        
        print_result(
            deleted,
            f"Verified deletion - Transaction no longer exists: {deleted}",
            {"verification_status": verify_response.status_code}
        )
        
        return success and deleted
    except Exception as e:
        print_result(False, f"Failed with error: {str(e)}")
        return False

def test_budget_crud():
    print_test_header("Budget CRUD Operations")
    results = {}
    
    # CREATE
    try:
        budget_data = {
            "category": "Food & Dining",
            "amount": 500.00,
            "month": "2025-11"
        }
        
        response = session.post(f"{BASE_URL}/api/budgets", json=budget_data)
        success = response.status_code == 200
        data = response.json() if success else {}
        budget_id = data.get('id')
        
        print_result(
            success,
            f"CREATE Budget - Status: {response.status_code}",
            data
        )
        results['create'] = success
        
    except Exception as e:
        print_result(False, f"CREATE failed: {str(e)}")
        results['create'] = False
        return results
    
    # READ
    try:
        response = session.get(f"{BASE_URL}/api/budgets")
        success = response.status_code == 200
        data = response.json() if success else []
        
        print_result(
            success and len(data) > 0,
            f"READ Budgets - Status: {response.status_code}, Count: {len(data)}",
            {"budgets_count": len(data), "first_budget": data[0] if data else None}
        )
        results['read'] = success
        
    except Exception as e:
        print_result(False, f"READ failed: {str(e)}")
        results['read'] = False
    
    # UPDATE
    try:
        update_data = {
            "amount": 600.00
        }
        
        response = session.patch(f"{BASE_URL}/api/budgets/{budget_id}", json=update_data)
        success = response.status_code == 200
        data = response.json() if success else {}
        
        amount_updated = str(data.get('amount')) == '600.00'
        
        print_result(
            success and amount_updated,
            f"UPDATE Budget - Status: {response.status_code}, Amount updated: {amount_updated}",
            data
        )
        results['update'] = success and amount_updated
        
    except Exception as e:
        print_result(False, f"UPDATE failed: {str(e)}")
        results['update'] = False
    
    # DELETE
    try:
        response = session.delete(f"{BASE_URL}/api/budgets/{budget_id}")
        success = response.status_code == 200
        
        print_result(
            success,
            f"DELETE Budget - Status: {response.status_code}",
            response.json() if success else {}
        )
        results['delete'] = success
        
    except Exception as e:
        print_result(False, f"DELETE failed: {str(e)}")
        results['delete'] = False
    
    return results

def test_goal_crud():
    print_test_header("Goal CRUD Operations")
    results = {}
    
    # CREATE
    try:
        goal_data = {
            "title": "Emergency Fund",
            "target_amount": 10000.00,
            "current_amount": 2500.00,
            "deadline": str(date.today() + timedelta(days=365))
        }
        
        response = session.post(f"{BASE_URL}/api/goals", json=goal_data)
        success = response.status_code == 200
        data = response.json() if success else {}
        goal_id = data.get('id')
        
        print_result(
            success,
            f"CREATE Goal - Status: {response.status_code}",
            data
        )
        results['create'] = success
        
    except Exception as e:
        print_result(False, f"CREATE failed: {str(e)}")
        results['create'] = False
        return results
    
    # READ
    try:
        response = session.get(f"{BASE_URL}/api/goals")
        success = response.status_code == 200
        data = response.json() if success else []
        
        print_result(
            success and len(data) > 0,
            f"READ Goals - Status: {response.status_code}, Count: {len(data)}",
            {"goals_count": len(data), "first_goal": data[0] if data else None}
        )
        results['read'] = success
        
    except Exception as e:
        print_result(False, f"READ failed: {str(e)}")
        results['read'] = False
    
    # UPDATE
    try:
        update_data = {
            "current_amount": 3500.00
        }
        
        response = session.patch(f"{BASE_URL}/api/goals/{goal_id}", json=update_data)
        success = response.status_code == 200
        data = response.json() if success else {}
        
        amount_updated = str(data.get('current_amount')) == '3500.00'
        
        print_result(
            success and amount_updated,
            f"UPDATE Goal - Status: {response.status_code}, Current amount updated: {amount_updated}",
            data
        )
        results['update'] = success and amount_updated
        
    except Exception as e:
        print_result(False, f"UPDATE failed: {str(e)}")
        results['update'] = False
    
    # DELETE
    try:
        response = session.delete(f"{BASE_URL}/api/goals/{goal_id}")
        success = response.status_code == 200
        
        print_result(
            success,
            f"DELETE Goal - Status: {response.status_code}",
            response.json() if success else {}
        )
        results['delete'] = success
        
    except Exception as e:
        print_result(False, f"DELETE failed: {str(e)}")
        results['delete'] = False
    
    return results

def test_bill_crud():
    print_test_header("Bill CRUD Operations")
    results = {}
    
    # CREATE
    try:
        bill_data = {
            "name": "Internet Bill",
            "amount": 79.99,
            "category": "Bills & Utilities",
            "due_date": str(date.today() + timedelta(days=15))
        }
        
        response = session.post(f"{BASE_URL}/api/bills", json=bill_data)
        success = response.status_code == 200
        data = response.json() if success else {}
        bill_id = data.get('id')
        
        print_result(
            success,
            f"CREATE Bill - Status: {response.status_code}",
            data
        )
        results['create'] = success
        
    except Exception as e:
        print_result(False, f"CREATE failed: {str(e)}")
        results['create'] = False
        return results
    
    # READ
    try:
        response = session.get(f"{BASE_URL}/api/bills")
        success = response.status_code == 200
        data = response.json() if success else []
        
        print_result(
            success and len(data) > 0,
            f"READ Bills - Status: {response.status_code}, Count: {len(data)}",
            {"bills_count": len(data), "first_bill": data[0] if data else None}
        )
        results['read'] = success
        
    except Exception as e:
        print_result(False, f"READ failed: {str(e)}")
        results['read'] = False
    
    # UPDATE
    try:
        update_data = {
            "amount": 89.99
        }
        
        response = session.patch(f"{BASE_URL}/api/bills/{bill_id}", json=update_data)
        success = response.status_code == 200
        data = response.json() if success else {}
        
        amount_updated = str(data.get('amount')) == '89.99'
        
        print_result(
            success and amount_updated,
            f"UPDATE Bill - Status: {response.status_code}, Amount updated: {amount_updated}",
            data
        )
        results['update'] = success and amount_updated
        
    except Exception as e:
        print_result(False, f"UPDATE failed: {str(e)}")
        results['update'] = False
    
    # DELETE
    try:
        response = session.delete(f"{BASE_URL}/api/bills/{bill_id}")
        success = response.status_code == 200
        
        print_result(
            success,
            f"DELETE Bill - Status: {response.status_code}",
            response.json() if success else {}
        )
        results['delete'] = success
        
    except Exception as e:
        print_result(False, f"DELETE failed: {str(e)}")
        results['delete'] = False
    
    return results

def print_summary(all_results):
    print(f"\n{'='*80}")
    print("TEST SUMMARY")
    print(f"{'='*80}")
    
    total_tests = 0
    passed_tests = 0
    
    for category, results in all_results.items():
        print(f"\n{category}:")
        if isinstance(results, dict):
            for test, passed in results.items():
                total_tests += 1
                if passed:
                    passed_tests += 1
                status = "✅" if passed else "❌"
                print(f"  {status} {test}")
        else:
            total_tests += 1
            if results:
                passed_tests += 1
            status = "✅" if results else "❌"
            print(f"  {status} {category}")
    
    print(f"\n{'='*80}")
    print(f"OVERALL: {passed_tests}/{total_tests} tests passed ({100*passed_tests//total_tests if total_tests > 0 else 0}%)")
    print(f"{'='*80}\n")
    
    return passed_tests == total_tests

def main():
    print("\n" + "="*80)
    print("SmartFinance.AI - Comprehensive API Test Suite")
    print("="*80)
    
    all_results = {}
    
    # Test 1: Demo Login
    login_success = test_demo_login()
    all_results['Demo Login'] = login_success
    
    if not login_success:
        print("\n❌ Demo login failed. Cannot proceed with authenticated tests.")
        return False
    
    # Test 2: Transaction Management
    print("\n" + "="*80)
    print("TRANSACTION MANAGEMENT TESTS")
    print("="*80)
    
    transaction_results = {}
    
    # Test with description
    trans_id_1 = test_transaction_with_description()
    transaction_results['create_with_description'] = trans_id_1 is not None
    
    # Test without description (auto-generate)
    trans_id_2 = test_transaction_without_description()
    transaction_results['create_without_description'] = trans_id_2 is not None
    
    # Test update to clear description
    if trans_id_1:
        update_success = test_update_transaction_clear_description(trans_id_1)
        transaction_results['update_clear_description'] = update_success
    
    # Test delete
    if trans_id_2:
        delete_success = test_delete_transaction(trans_id_2)
        transaction_results['delete'] = delete_success
    
    all_results['Transactions'] = transaction_results
    
    # Test 3: Budget CRUD
    budget_results = test_budget_crud()
    all_results['Budgets'] = budget_results
    
    # Test 4: Goal CRUD
    goal_results = test_goal_crud()
    all_results['Goals'] = goal_results
    
    # Test 5: Bill CRUD
    bill_results = test_bill_crud()
    all_results['Bills'] = bill_results
    
    # Print summary
    all_passed = print_summary(all_results)
    
    return all_passed

if __name__ == "__main__":
    try:
        success = main()
        exit(0 if success else 1)
    except Exception as e:
        print(f"\n❌ Test suite failed with error: {str(e)}")
        import traceback
        traceback.print_exc()
        exit(1)
