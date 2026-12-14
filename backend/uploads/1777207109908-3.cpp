#include <iostream>
using namespace std;

class BankAccount {
private:
    int accountNumber;
    float balance;
 
    
    static int totalAccounts;
    static float totalBalance;

public:
    
    BankAccount(int accNo) {
        accountNumber = accNo;

        do {
            cout << "Enter initial balance for Account " << accountNumber << ": ";
            cin >> balance;

            if (balance < 0) {
                cout << "Error: Balance cannot be negative. Try again.\n";
            }
        } while (balance < 0);

        totalAccounts++;
        totalBalance += balance;
    }

    
    static void displayTotalAccounts() {
        cout << "\nTotal Accounts Created: " << totalAccounts << endl;
    }

    
    static void displayTotalBalance() {
        cout << "Total Balance in Bank: " << totalBalance << endl;
    }

    
    void showAscendingBalance(BankAccount other) {
        cout << "\nAccount Details in Ascending Order of Balance:\n";

        if (balance < other.balance) {
            cout << "Account " << accountNumber << " : " << balance << endl;
            cout << "Account " << other.accountNumber << " : " << other.balance << endl;
        } else {
            cout << "Account " << other.accountNumber << " : " << other.balance << endl;
            cout << "Account " << accountNumber << " : " << balance << endl;
        }
    }
};


int BankAccount::totalAccounts = 0;
float BankAccount::totalBalance = 0.0;

int main() {
    int acc1, acc2;

    
    do {
        cout << "Enter Account Number for first account: ";
        cin >> acc1;

        if (acc1 <= 0) {
            cout << "Error: Account number must be positive.\n";
        }
    } while (acc1 <= 0);

    BankAccount b1(acc1);

    
    do {
        cout << "Enter Account Number for second account: ";
        cin >> acc2;

        if (acc2 <= 0) {
            cout << "Error: Account number must be positive.\n";
        }
        else if (acc2 == acc1) {
            cout << "Error: Account number already exists. Enter a different number.\n";
        }

    } while (acc2 <= 0 || acc2 == acc1);

    BankAccount b2(acc2);

    
    BankAccount::displayTotalAccounts();
    BankAccount::displayTotalBalance();

    
    b1.showAscendingBalance(b2);

    return 0;
}