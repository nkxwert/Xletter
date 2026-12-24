def approve(t):
    for name in ['age','terms','privacy']:
        t.check('#accept input[name='+name+']')
    t.click('#accept button.red')
