# How to run on Mobile / Tablet

To use this application on your mobile device, you need to host it on your computer and access it via your local network.

## Prerequisite
Your computer and mobile device must be connected to the **same Wi-Fi / Network**.

## Step 1: Start a Local Server
Since you don't have Node.js or Python installed globally, the easiest way is using VS Code.

### If you are using VS Code:
1.  Install the **"Live Server"** extension (by Ritwick Dey).
2.  Open the `index.html` file in this folder (`Multiple Devices Version`).
3.  Click the **"Go Live"** button at the bottom right corner of VS Code.
4.  It will open a browser window (usually `http://127.0.0.1:5500`).

## Step 2: Connect from Mobile

1.  On your mobile device, open a Browser (Chrome/Safari).
2.  Type the following address:

    **`http://192.168.1.76:5500`**

    *(Note: If VS Code uses a different port than 5500, replace 5500 with the port number you see in your browser)*

## Troubleshooting
- **Firewall**: If it doesn't load, your Windows Firewall might be blocking the connection. You may need to allow VS Code through the firewall.
- **Port**: Make sure you use the correct port number shown in your PC's browser address bar.
